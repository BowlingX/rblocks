import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  validateNodeProps,
} from '@rblocks/core/cms'
import { getSchemaAtPath } from '@rblocks/core/schema/meta'
import { serializeWithFragments } from '@rblocks/core/yjs'
import * as z from 'zod'

import type { ComponentDescriptor } from '#registry/project-schema.js'

import type { RuntimeCheckContext } from './check-context.js'
import type { EditOp, OpProblem } from './ops.js'

import { resolvedBagProblems } from './bag-checks.js'
import { blankStringProblems } from './blank-strings.js'
import { problems } from './check-context.js'
import { indexBoundProblems } from './index-bounds.js'
import { newIssueProblems } from './new-issues.js'
import { propsFrom } from './reference-targets.js'
import {
  droppedKeyPaths,
  patchProblems,
  unrefusedIssues,
  withUnionNote,
} from './undeclared-keys.js'

const PATH_HINT = '; array items are addressed by index, as in `items.0.title`'

function notAPropOf(path: string, type: string, hint = '') {
  return `"${path}" is not a prop of "${type}". Call describe_component for the schema${hint}.`
}

export interface PropsTarget {
  type: string
  schema: SchemaRegistry[string]
  descriptor: ComponentDescriptor | undefined
}

/**
 * Slots and symbol refs have no props schema (a write would land raw in the props map) and a
 * type outside the registry cannot be validated at all. A string is the refusal message.
 */
export function resolvePropsTarget(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  ctx: RuntimeCheckContext,
): PropsTarget | string {
  const type = doc.getNodeType(nodeId)
  if (!type) {
    return `No node "${nodeId}" in this document. Call get_document for its current node ids.`
  }
  if (type === NODE_TYPE_SLOT) {
    return `"${nodeId}" is a slot, which holds no props of its own. Patch the node inside it, or the component that declares it.`
  }
  if (type === NODE_TYPE_SYMBOL_REF) {
    return `"${nodeId}" is a symbol reference, which holds no props of its own. Edit the symbol it points at instead.`
  }
  const schema = ctx.schemaRegistry[type]
  if (!schema) {
    return `"${type}" is not in the component registry, so a patch to it cannot be validated. Call list_components for the types this project defines.`
  }
  const descriptor = ctx.components.find((component) => component.type === type)
  return { type, schema, descriptor }
}

export function propProblems(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'set_props' }>,
  index: number,
  ctx: RuntimeCheckContext,
): OpProblem[] {
  const resolved = resolvePropsTarget(doc, op.node, ctx)
  if (typeof resolved === 'string') return problems(index, op.op, resolved)
  const { type, schema, descriptor } = resolved
  const current = doc.getNodeProps(op.node)
  const bounds = indexBoundProblems(current, Object.keys(op.patch))
  if (bounds.length > 0) return problems(index, op.op, ...bounds)
  const props = propsFrom(op.patch, current)
  const bag = resolvedBagProblems(op.patch, descriptor, ctx, props)
  if (bag.unresolved) return problems(index, op.op, ...bag.messages)

  const patch = patchProblems(
    op.patch,
    (path) => getSchemaAtPath(schema.props, path, props) ?? undefined,
    (path) => notAPropOf(path, type, PATH_HINT),
    bag.refused,
  )
  Object.assign(op.patch, patch.parsed)
  const messages = [...bag.messages, ...patch.messages]
  if (messages.length === 0 && current) {
    const read = () =>
      serializeWithFragments(current) as Record<string, unknown>
    messages.push(
      ...newIssueProblems(schema.props, read, op.patch, 'The props'),
    )
  }
  return problems(index, op.op, ...messages)
}

function notAPath(key: string) {
  return `"${key}" is a path, and creation props take whole values. Nest it under "${key.split('.')[0]}", or create the component first and address the path with set_props.`
}

/**
 * A dotted key at the top level is a path the caller meant as nesting; anywhere
 * deeper the same string is a genuine-nested key.
 */
function creationKeyProblem(
  path: string,
  props: Record<string, unknown>,
  type: string,
) {
  if (!(path in props)) return withUnionNote(notAPropOf(path, type))
  return path.includes('.') ? notAPath(path) : notAPropOf(path, type)
}

/** For a failed parse, where the drop walk has no output to compare. */
function undeclaredPropProblems(
  props: Record<string, unknown>,
  schema: SchemaRegistry[string],
  type: string,
): string[] {
  const shape = schema.props.shape as Record<string, z.ZodType>
  return Object.keys(props)
    .filter((key) => !(key in shape))
    .map((key) => creationKeyProblem(key, props, type))
}

/**
 * Validated here rather than left to `addNode`: it throws inside the transaction, so an invalid
 * op halfway through a batch would apply and broadcast everything before it.
 */
export function createPropsProblems(
  op: Extract<EditOp, { op: 'add_component' }>,
  index: number,
  ctx: RuntimeCheckContext,
): OpProblem[] {
  const props = op.props ?? {}
  const descriptor = ctx.components.find(
    (component) => component.type === op.type,
  )
  const bag = resolvedBagProblems(props, descriptor, ctx)
  if (bag.unresolved) return problems(index, op.op, ...bag.messages)

  const messages = [...bag.messages]
  const schema = ctx.schemaRegistry[op.type]
  if (schema) {
    const parsed = validateNodeProps(schema, op.type, props)
    if (parsed.success) {
      for (const dropped of droppedKeyPaths(props, parsed.parsedProps)) {
        messages.push(creationKeyProblem(dropped, props, op.type))
      }
      messages.push(...blankStringProblems(schema.props, props))
    } else {
      const issues = unrefusedIssues(parsed.error.issues, bag.refused)
      messages.push(
        ...undeclaredPropProblems(props, schema, op.type),
        ...(issues.length > 0
          ? [
              `Invalid props for "${op.type}":\n\n${z.prettifyError(new z.ZodError(issues))}`,
            ]
          : []),
      )
    }
  }
  return problems(index, op.op, ...messages)
}
