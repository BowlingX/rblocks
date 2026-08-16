import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  validateNodeProps,
} from '@rblocks/core/cms'
import { getSchemaAtPath } from '@rblocks/core/schema/meta'
import { z } from 'zod'

import type { ComponentDescriptor } from '../registry/project-schema.js'
import type { RichTextSchemaConstraint } from '../registry/richtext-constraints.js'
import type { McpDocumentTypeRegistry } from '../registry/types.js'
import type { EditOp } from './ops.js'
import type { ResolvedAsset } from './resolve-assets.js'
import type { ResolvedLink } from './resolve-links.js'
import type { SymbolResolutions } from './resolve-symbols.js'
import type { OpProblem } from './static-checks.js'

import { isTouchedIssue, mergedProps } from './merged-props.js'
import { movePlacementProblem } from './move-placement.js'
import { referenceProblems } from './reference-check.js'
import { isRefAddress } from './refs.js'
import { applyAssetResolutions } from './resolve-assets.js'
import { applyLinkResolutions } from './resolve-links.js'
import { richTextProblems } from './richtext-check.js'
import { richTextTargets } from './richtext-targets.js'

const ROOT = 'root'

export interface RuntimeCheckContext {
  components: ComponentDescriptor[]
  /** Live zod schemas — what actually validates props. */
  schemaRegistry: SchemaRegistry
  documentTypes: McpDocumentTypeRegistry
  symbols: SymbolResolutions
  assets: Map<string, ResolvedAsset>
  links: Map<string, ResolvedLink>
}

function problems(
  index: number,
  op: string,
  ...messages: string[]
): OpProblem[] {
  return messages.map((message) => ({ index, op, message }))
}

/**
 * Resolution runs first: the schema describes the resolved marker, so an
 * unresolved id would draw a second, misleading complaint.
 */
export function resolvedRichTextProblems(
  resolve: readonly unknown[],
  validate: unknown,
  constraint: RichTextSchemaConstraint,
  ctx: RuntimeCheckContext,
): string[] {
  const links = resolve.flatMap((part) => applyLinkResolutions(part, ctx.links))
  if (links.length > 0) return links

  const assets = resolve.flatMap((part) =>
    applyAssetResolutions(part, constraint, ctx.assets),
  )
  if (assets.length > 0) return assets

  return richTextProblems(validate, constraint)
}

function richTextBagProblems(
  props: Record<string, unknown>,
  descriptor: ComponentDescriptor | undefined,
  ctx: RuntimeCheckContext,
): string[] {
  const messages: string[] = []

  for (const [path, value] of Object.entries(props)) {
    for (const target of richTextTargets(descriptor, path, value)) {
      const found = resolvedRichTextProblems(
        [target.value],
        target.value,
        target.constraint,
        ctx,
      )
      for (const message of found) {
        messages.push(`"${target.path}": ${message}`)
      }
    }
  }
  return messages
}

/**
 * `setNodeField` writes whatever it's handed — an unknown path just grows a
 * new key, and a wrongly typed value reaches storage and then the renderer.
 * `add_component` gets validation from `validateNodeProps`, but that describes
 * the whole prop set, not the one field a patch names.
 */
function patchSchemaProblems(
  patch: Record<string, unknown>,
  schema: SchemaRegistry[string],
  type: string,
): string[] {
  const messages: string[] = []

  for (const [path, value] of Object.entries(patch)) {
    const fieldSchema = getSchemaAtPath(schema.props, path)
    if (!fieldSchema) {
      messages.push(
        `"${path}" is not a prop of "${type}". Call describe_component for the schema; array items are addressed by index, as in \`items.0.title\`.`,
      )
      continue
    }
    const result = fieldSchema.safeParse(value)
    if (!result.success) {
      messages.push(`"${path}": ${z.prettifyError(result.error)}`)
    }
  }
  return messages
}

/**
 * The leaf schema a dot path names says nothing about the value the write
 * leaves behind: `image.id` alone parses as a uuid and stores an asset
 * reference with no `kind`, which the editor then refuses to render. So the
 * merged prop is parsed too, reporting only what the write itself caused.
 */
function mergedPatchProblems(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'set_props' }>,
  schema: SchemaRegistry[string],
): string[] {
  const messages: string[] = []

  for (const merged of mergedProps(doc, op.node, op.patch)) {
    const fieldSchema = getSchemaAtPath(schema.props, merged.path)
    if (!fieldSchema) continue

    const result = fieldSchema.safeParse(merged.value)
    if (result.success) continue

    const issues = result.error.issues.filter((issue) =>
      isTouchedIssue(merged.touched, issue.path),
    )
    if (issues.length === 0) continue
    messages.push(
      `"${merged.path}" would not be valid after this patch: ${z.prettifyError(new z.ZodError(issues))}`,
    )
  }
  return messages
}

export interface PropsTarget {
  type: string
  schema: SchemaRegistry[string]
  descriptor: ComponentDescriptor | undefined
}

/**
 * Slots and symbol refs have no props schema — a write against one would land
 * whatever it's handed straight in the node's props map — and a type outside
 * the registry cannot be validated at all. A string is the refusal message.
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

function propProblems(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'set_props' }>,
  index: number,
  ctx: RuntimeCheckContext,
): OpProblem[] {
  const resolved = resolvePropsTarget(doc, op.node, ctx)
  if (typeof resolved === 'string') return problems(index, op.op, resolved)
  const { type, schema, descriptor } = resolved
  // References first: they rewrite each value from the resolved row, so
  // everything after this validates what will actually be stored.
  const references = referenceProblems(op.patch, descriptor, ctx)
  if (references.unresolved)
    return problems(index, op.op, ...references.messages)

  return problems(
    index,
    op.op,
    ...references.messages,
    ...richTextBagProblems(op.patch, descriptor, ctx),
    ...patchSchemaProblems(op.patch, schema, type),
    ...mergedPatchProblems(doc, op, schema),
  )
}

function nodeMustExist(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  index: number,
  op: string,
): OpProblem[] {
  if (doc.getNodeType(nodeId)) return []
  return problems(
    index,
    op,
    `No node "${nodeId}" in this document. Call get_document for its current node ids.`,
  )
}

/**
 * `safeParse` strips a key the schema does not declare rather than refusing
 * it, and `populatePropsFromSchema` then writes it into the node verbatim — so
 * a typo, or a dot path where creation takes whole values, reaches storage as
 * a prop nothing reads.
 */
function undeclaredPropProblems(
  props: Record<string, unknown>,
  schema: SchemaRegistry[string],
  type: string,
): string[] {
  const shape = schema.props.shape as Record<string, z.ZodType>
  return Object.keys(props)
    .filter((key) => !(key in shape))
    .map((key) =>
      key.includes('.')
        ? `"${key}" is a path, and creation props take whole values. Nest it under "${key.split('.')[0]}", or create the component first and address the path with set_props.`
        : `"${key}" is not a prop of "${type}". Call describe_component for the schema.`,
    )
}

/**
 * Validated here rather than left to `addNode`: `addNode` parses props too,
 * but it throws, and runs inside the transaction — an invalid op halfway
 * through a batch would apply and broadcast everything before it.
 */
function createPropsProblems(
  op: Extract<EditOp, { op: 'add_component' }>,
  index: number,
  ctx: RuntimeCheckContext,
): OpProblem[] {
  const props = op.props ?? {}
  const descriptor = ctx.components.find(
    (component) => component.type === op.type,
  )
  const references = referenceProblems(props, descriptor, ctx)
  if (references.unresolved) {
    return problems(index, op.op, ...references.messages)
  }

  const messages = [
    ...references.messages,
    ...richTextBagProblems(props, descriptor, ctx),
  ]
  const schema = ctx.schemaRegistry[op.type]
  if (schema) {
    messages.push(...undeclaredPropProblems(props, schema, op.type))
    const parsed = validateNodeProps(schema, op.type, props)
    if (!parsed.success) messages.push(parsed.message)
  }
  return problems(index, op.op, ...messages)
}

function metaProblems(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'set_document_meta' }>,
  index: number,
  ctx: RuntimeCheckContext,
): OpProblem[] {
  const docType = doc.getDocType()
  if (!docType) {
    return problems(
      index,
      op.op,
      'This document has no type, so it has no metadata schema. Symbols carry no document type.',
    )
  }
  const schema = ctx.documentTypes[docType]
  if (!schema) {
    const known = Object.keys(ctx.documentTypes).join(', ')
    return problems(
      index,
      op.op,
      `Document type "${docType}" is not in the registry. Known types: ${known || '(none configured)'}`,
    )
  }
  const shape = (schema.meta as unknown as z.ZodObject<z.ZodRawShape>)
    .shape as Record<string, z.ZodType>
  const messages: string[] = []
  for (const [key, value] of Object.entries(op.patch)) {
    const field = shape[key]
    if (!field) {
      messages.push(
        `"${key}" is not a metadata field of document type "${docType}". Call list_document_types for the schema.`,
      )
      continue
    }
    const result = field.safeParse(value)
    if (!result.success) {
      messages.push(`"${key}": ${z.prettifyError(result.error)}`)
    }
  }
  return problems(index, op.op, ...messages)
}

function dropProblems(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'add_component' | 'add_symbol_ref' }>,
  index: number,
): OpProblem[] {
  // Root isn't a node in `values` — canDropType throws internally if asked about
  // it. A ref names a slot this batch has yet to create, and refProblems already
  // proved it exists on that type and accepts this child.
  if (op.parent === ROOT || isRefAddress(op.parent)) return []

  if (doc.getNodeType(op.parent) !== NODE_TYPE_SLOT) {
    return problems(
      index,
      op.op,
      `"${op.parent}" is not a slot in this document. Slots exist only once their component does; get_document lists the current ids.`,
    )
  }

  const symbolRef = op.op === 'add_symbol_ref'
  const childType = symbolRef ? NODE_TYPE_SYMBOL_REF : op.type
  if (doc.canDropType(childType, op.parent, 'inside')) return []
  return problems(
    index,
    op.op,
    symbolRef
      ? `This slot does not accept symbol references. A slot that restricts its children must list "${NODE_TYPE_SYMBOL_REF}" in allowedTypes.`
      : `"${childType}" is not an allowed child of "${op.parent}". Check the slot's allowedTypes with describe_component.`,
  )
}

function symbolRefProblems(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'add_symbol_ref' }>,
  index: number,
  symbols: SymbolResolutions,
): OpProblem[] {
  const documentId = symbols.get(index)
  if (!documentId) return []
  if (documentId === doc.documentId) {
    return problems(index, op.op, 'A symbol cannot reference itself.')
  }
  return dropProblems(doc, op, index)
}

function moveProblems(
  doc: PageDocument<SchemaRegistry>,
  op: Extract<EditOp, { op: 'move' }>,
  index: number,
  ctx: RuntimeCheckContext,
): OpProblem[] {
  const nodeType = doc.getNodeType(op.node)
  if (!nodeType) return nodeMustExist(doc, op.node, index, op.op)
  if (op.target === ROOT) {
    return problems(
      index,
      op.op,
      'The document root cannot be a move target. Position the node `before` or `after` a top-level node instead.',
    )
  }
  if (!doc.getNodeType(op.target)) {
    return problems(
      index,
      op.op,
      `No node "${op.target}" in this document. Call get_document for its current node ids.`,
    )
  }

  const placement = movePlacementProblem(doc, ctx.schemaRegistry, op, nodeType)
  return placement ? problems(index, op.op, placement) : []
}

/**
 * Checks that need the synced document, run after sync and before the
 * transaction opens: `Y.transact` does not roll back, so an op that throws
 * halfway leaves the document partly edited.
 */
export function runtimeOpProblems(
  doc: PageDocument<SchemaRegistry>,
  ops: EditOp[],
  ctx: RuntimeCheckContext,
): OpProblem[] {
  return ops.flatMap((op, index) => {
    switch (op.op) {
      case 'add_component':
        return [
          ...dropProblems(doc, op, index),
          ...createPropsProblems(op, index, ctx),
        ]
      case 'add_symbol_ref':
        return symbolRefProblems(doc, op, index, ctx.symbols)
      case 'set_props':
        return propProblems(doc, op, index, ctx)
      case 'set_document_meta':
        return metaProblems(doc, op, index, ctx)
      case 'set_node_name':
      case 'delete':
      case 'duplicate':
        return nodeMustExist(doc, op.node, index, op.op)
      case 'move':
        return moveProblems(doc, op, index, ctx)
      // edit_richtext is deliberately absent: prepareRichTextEdits checks it,
      // where the assembled write targets the checks are about live.
      default:
        return []
    }
  })
}
