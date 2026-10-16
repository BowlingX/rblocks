import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { LookupTransport } from '@rblocks/core/cms/lookups'
import type {
  EditingPresence,
  EditingTarget,
} from '@rblocks/core/sync/awareness'

import { createPageDocument, NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'
import { failureMessage } from '@rblocks/core/internal/utils/failure-message.js'
import { makeYDoc } from '@rblocks/core/yjs'
import * as Y from 'yjs'
import * as z from 'zod'

import type { RuntimeCheckContext } from '#edit/check-context.js'
import type { OpProblem } from '#edit/ops.js'
import type { GraphQLClient } from '#graphql/client.js'

import { type ApplyContext, applyOp } from '#edit/apply.js'
import { problems as opProblems } from '#edit/check-context.js'
import { editingTargetsOf } from '#edit/editing-targets.js'
import { fetchLookupResolutions } from '#edit/lookup-values.js'
import { EditOp, writtenValuesOf } from '#edit/ops.js'
import { referenceIdsOf } from '#edit/reference-ids.js'
import { embeddedAssetIds, fetchAssets } from '#edit/resolve-assets.js'
import { embeddedLinkRowIds, fetchLinkTargets } from '#edit/resolve-links.js'
import { resolveSymbolRefs } from '#edit/resolve-symbols.js'
import { prepareRichTextEdits } from '#edit/richtext-edit.js'
import { runtimeOpProblems } from '#edit/runtime-checks.js'

import { errorResult } from './result.js'

export function editDescription(target: string, readTool: string) {
  return [
    `Apply a batch of edits to ${target} as one live change. Every op is`,
    'validated first, so a refused batch changes nothing; richtext is checked',
    "against its field's schema.",
    `Node and slot ids come from ${readTool}; a slot is \`\${nodeId}:\${slotName}\`.`,
    'The result lists `created` node ids in op order with the `ref` each was',
    'given. Within a batch, `"ref": "<alias>"` on the add_component that',
    'creates a parent lets later ops write `parent: "@<alias>:<slotName>"`; the',
    'defining op comes first and `@` addresses only `parent`.',
    'add_component materialises `defaultProps` and `defaultSlots`; pass',
    '`"seedDefaultSlots": false`, or a list of slot names, to create slots empty.',
    '`edit_richtext` edits one field per block by 0-based index from',
    `${readTool}; pass \`expect\` so a stale index refuses instead of overwriting`,
    'a parallel human edit. A `singleBlock` field is `replace` at index 0; a',
    'whole-field set_props write suits first fills.',
    `\`set_node_name\` labels a node in the layers panel; ${readTool} reports`,
    'them under `names`.',
  ].join(' ')
}

export const EditOpsSchema = z
  .array(EditOp)
  .min(1)
  .describe('Applied in order, as one transaction.')

const CreatedNodeSchema = z.object({
  index: z.number().describe('Index of the op that created it.'),
  id: z.string(),
  type: z.string(),
  ref: z
    .string()
    .optional()
    .describe(
      'The alias the op was given, so a follow-up batch can match it to the real id.',
    ),
})

const EditedRichTextSchema = z.object({
  index: z.number().describe('Index of the op that wrote it.'),
  node: z.string(),
  path: z.string(),
  blocks: z.number().describe('Block count of the field after the edit.'),
  changed: z.array(z.number()).describe('Final indices written.'),
})

export const EditOutcomeShape = {
  applied: z.number().describe('Number of ops applied, all or nothing.'),
  created: z.array(CreatedNodeSchema).optional(),
  richtext: z.array(EditedRichTextSchema).optional(),
}

export type EditResolutions = Pick<
  RuntimeCheckContext,
  'symbols' | 'assets' | 'links' | 'lookups'
>

export type EditContext = {
  gql: GraphQLClient
  /** Checks written lookup values; without it, writing a lookup prop is refused. */
  lookup?: LookupTransport
} & Omit<RuntimeCheckContext, keyof EditResolutions>

export type CreatedNode = z.infer<typeof CreatedNodeSchema>
export type EditedRichText = z.infer<typeof EditedRichTextSchema>

export interface BatchOutcome {
  problems: OpProblem[]
  created: CreatedNode[]
  richtext: EditedRichText[]
}

export function problemText(problems: OpProblem[]) {
  const lines = problems.map(
    (problem) => `  ops[${problem.index}] (${problem.op}): ${problem.message}`,
  )
  return `Nothing was changed. ${problems.length} problem(s):\n${lines.join('\n')}`
}

export function problemReport(problems: OpProblem[]) {
  return errorResult(problemText(problems))
}

function createdTypeOf(op: EditOp) {
  return op.op === 'add_component' ? op.type : NODE_TYPE_SYMBOL_REF
}

function embeddedIdsOf(ops: EditOp[], scan: (value: unknown) => string[]) {
  return ops.flatMap((op) =>
    writtenValuesOf(op).flatMap((value) => scan(value)),
  )
}

export async function resolveEditInputs(ctx: EditContext, ops: EditOp[]) {
  const referenced = referenceIdsOf(ops, ctx.components, ctx.documentTypes)
  const [symbols, assets, links, lookups] = await Promise.all([
    resolveSymbolRefs(ctx.gql, ops),
    fetchAssets(ctx.gql, [
      ...new Set(embeddedIdsOf(ops, embeddedAssetIds)).union(
        new Set(referenced.assets),
      ),
    ]),
    fetchLinkTargets(ctx.gql, [
      ...new Set(embeddedIdsOf(ops, embeddedLinkRowIds)).union(
        new Set(referenced.links),
      ),
    ]),
    fetchLookupResolutions(ctx.lookup, ops, ctx.components, ctx.documentTypes),
  ])
  return {
    problems: symbols.problems,
    resolutions: {
      symbols: symbols.resolutions,
      assets,
      links,
      lookups,
    },
  }
}

/** Applies one op per call; a `ref` an op defines resolves for the ops after it. */
function opRunner(
  doc: PageDocument<SchemaRegistry>,
  applyCtx: Omit<ApplyContext, 'refs'>,
) {
  const refs = new Map<string, string>()
  return (op: EditOp, index: number) => {
    const id = applyOp(doc, op, index, { ...applyCtx, refs })
    if (!id) return []
    const ref = op.op === 'add_component' ? op.ref : undefined
    if (ref) refs.set(ref, id)
    return [{ index, id, type: createdTypeOf(op), ref }]
  }
}

function addressedNodeIds(op: EditOp) {
  const ids = 'node' in op ? [op.node] : []
  return op.op === 'move' ? [...ids, op.target] : ids
}

/**
 * `Y.transact` cannot roll back, so the batch runs on a copy first: an op that throws there,
 * or addresses a node an earlier op removed, refuses the batch before the live document changes.
 */
function dryRunProblems(
  doc: PageDocument<SchemaRegistry>,
  ops: EditOp[],
  applyCtx: Omit<ApplyContext, 'refs'>,
  documentTypeRegistry: EditContext['documentTypeRegistry'],
) {
  using ydoc = makeYDoc()
  Y.applyUpdate(ydoc, Y.encodeStateAsUpdate(doc.ydoc))
  const copy = createPageDocument({
    ydoc,
    registry: doc.registry,
    documentId: doc.documentId,
    documentTypeRegistry,
  })
  const run = opRunner(copy, applyCtx)
  for (const [index, op] of ops.entries()) {
    const removed = addressedNodeIds(op).find((id) => !copy.getNodeType(id))
    if (removed) {
      return opProblems(
        index,
        op.op,
        `"${removed}" is removed by an earlier op in this batch`,
      )
    }
    try {
      run(op, index)
    } catch (error) {
      return opProblems(
        index,
        op.op,
        `fails after the earlier ops in this batch: ${failureMessage(error)}`,
      )
    }
  }
  return []
}

/**
 * Stays synchronous end to end: remote Yjs updates apply on the event loop, so nothing
 * can land between reading the live fragments and the transact that writes them.
 */
export function applyBatch(
  doc: PageDocument<SchemaRegistry>,
  ctx: EditContext,
  ops: EditOp[],
  resolutions: EditResolutions,
): BatchOutcome {
  const checkCtx = {
    components: ctx.components,
    schemaRegistry: ctx.schemaRegistry,
    documentTypes: ctx.documentTypes,
    documentTypeRegistry: ctx.documentTypeRegistry,
    ...resolutions,
  }
  const prepared = prepareRichTextEdits(doc, ops, checkCtx)
  const applyCtx = { symbols: resolutions.symbols, richtext: prepared.targets }
  const checked = [
    ...runtimeOpProblems(doc, ops, checkCtx),
    ...prepared.problems,
  ]
  const problems =
    checked.length > 0
      ? checked
      : dryRunProblems(doc, ops, applyCtx, ctx.documentTypeRegistry)
  if (problems.length > 0) return { problems, created: [], richtext: [] }

  const run = opRunner(doc, applyCtx)
  const created = doc.ydoc.transact(() =>
    ops.flatMap((op, index) => run(op, index)),
  )
  const richtext: EditedRichText[] = [...prepared.targets].map(
    ([index, written]) => {
      const op = ops[index] as Extract<EditOp, { op: 'edit_richtext' }>
      return {
        index,
        node: op.node,
        path: op.path,
        blocks: written.json.content.length,
        changed: written.changed,
      }
    },
  )
  return { problems: [], created, richtext }
}

const asIs = (target: EditingTarget) => target

/**
 * The marker settles in `finally`, so a refused batch never leaves one behind;
 * created ids exist only post-transact, so the extend is what marks root adds.
 */
export function applyHeld(
  editing: EditingPresence,
  ops: EditOp[],
  apply: () => BatchOutcome,
  tag: (target: EditingTarget) => EditingTarget = asIs,
) {
  const hold = editing.hold(editingTargetsOf(ops).map((target) => tag(target)))
  try {
    const outcome = apply()
    if (outcome.created.length > 0) {
      hold.extend(outcome.created.map((node) => tag({ node: node.id })))
    }
    return outcome
  } finally {
    hold.settle()
  }
}

export function outcomeFields(ops: EditOp[], outcome: BatchOutcome) {
  return {
    applied: ops.length,
    ...(outcome.created.length > 0 ? { created: outcome.created } : {}),
    ...(outcome.richtext.length > 0 ? { richtext: outcome.richtext } : {}),
  }
}
