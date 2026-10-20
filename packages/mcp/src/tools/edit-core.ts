import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type {
  EditingPresence,
  EditingTarget,
} from '@rblocks/core/sync/awareness'

import * as z from 'zod'

import type { RuntimeCheckContext } from '#edit/check-context.js'
import type {
  FieldResolutions,
  FieldResolver,
} from '#edit/field-resolutions.js'
import type { OpProblem } from '#edit/ops.js'

import { checkBatch, opRunner } from '#edit/batch-check.js'
import { editingTargetsOf } from '#edit/editing-targets.js'
import { resolveFieldWrites } from '#edit/field-resolutions.js'
import { indented } from '#edit/issue-lines.js'
import { EditOp, writtenValuesOf } from '#edit/ops.js'
import { fieldWritesOf } from '#edit/reference-ids.js'
import { resolveSymbolRefs } from '#edit/resolve-symbols.js'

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

/** Bounds the backend work and the document copy one batch can cause. */
const MAX_BATCH_OPS = 200

export const EditOpsSchema = z
  .array(EditOp)
  .min(1)
  .max(MAX_BATCH_OPS)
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

export type EditResolutions = FieldResolutions &
  Pick<RuntimeCheckContext, 'symbols'>

export type EditContext = FieldResolver &
  Omit<RuntimeCheckContext, keyof EditResolutions>

export type CreatedNode = z.infer<typeof CreatedNodeSchema>
export type EditedRichText = z.infer<typeof EditedRichTextSchema>

export interface BatchOutcome {
  problems: OpProblem[]
  created: CreatedNode[]
  richtext: EditedRichText[]
}

/** Refuses a whole write, one line per problem. */
export function problemSummary(lines: readonly string[]) {
  return `Nothing was changed. ${lines.length} problem(s):\n${indented(lines)}`
}

export function problemText(problems: OpProblem[]) {
  return problemSummary(
    problems.map(
      (problem) => `ops[${problem.index}] (${problem.op}): ${problem.message}`,
    ),
  )
}

export function problemReport(problems: OpProblem[]) {
  return errorResult(problemText(problems))
}

export async function resolveEditInputs(ctx: EditContext, ops: EditOp[]) {
  const [symbols, fields] = await Promise.all([
    resolveSymbolRefs(ctx.gql, ops),
    resolveFieldWrites(
      ctx,
      fieldWritesOf(ops, ctx.components, ctx.documentTypes),
      ops.flatMap((op) => writtenValuesOf(op)),
    ),
  ])
  return {
    problems: symbols.problems,
    resolutions: { symbols: symbols.resolutions, ...fields },
  }
}

/**
 * Stays synchronous end to end: remote Yjs updates apply on the event loop, so nothing
 * can land between copying the live document for the checks and the transact that writes it.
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
  const checked = checkBatch(doc, ops, checkCtx)
  if (checked.problems.length > 0) {
    return { problems: checked.problems, created: [], richtext: [] }
  }

  const runner = opRunner(doc, {
    symbols: resolutions.symbols,
    richtext: checked.targets,
  })
  const created = doc.ydoc.transact(() =>
    ops.flatMap((op, index) => runner.run(op, index)),
  )
  const richtext: EditedRichText[] = [...checked.targets].map(
    ([index, written]) => {
      const op = runner.resolve(ops[index]!) as Extract<
        EditOp,
        { op: 'edit_richtext' }
      >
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
