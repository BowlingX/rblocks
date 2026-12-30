import * as z from 'zod'

import { SeedDefaultSlotsSchema } from './seed-default-slots.js'

const NodeId = z
  .string()
  .min(1)
  .describe(
    'A node id, or `@<ref>` naming the node an earlier op in this batch creates.',
  )

/**
 * Nodes may live only at `root` or inside a slot: a subtree parked elsewhere is dropped by
 * every renderer while still being emitted by the serializer.
 */
const ParentId = z
  .string()
  .min(1)
  .describe(
    '`root`, a slot id `${nodeId}:${slotName}`, or `@${ref}:${slotName}` naming the `ref` of an earlier add_component in this batch.',
  )

const Ref = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/u)
  .describe(
    'Alias for the node this op creates; later ops in the batch address it as `@<ref>` and its slots as `@<ref>:<slotName>`. Echoed back under `created`.',
  )

const AddComponentOp = z.strictObject({
  op: z.literal('add_component'),
  parent: ParentId,
  type: z.string().min(1).describe('Component type from list_components.'),
  ref: Ref.optional(),
  seedDefaultSlots: SeedDefaultSlotsSchema.optional(),
  props: z
    .record(z.string(), z.unknown())
    .optional()
    .describe(
      'Prop names to whole values, not paths. Asset and link props (`references` in describe_component) take an id.',
    ),
})

const Revision = z
  .string()
  .optional()
  .describe(
    "The `revision` a node read reported; the batch is refused when the node's props changed since, and the result reports the next one. Leave out to write over any change.",
  )

const SetPropsOp = z.strictObject({
  op: z.literal('set_props'),
  node: NodeId,
  revision: Revision,
  patch: z
    .record(z.string(), z.unknown())
    .describe(
      'Dot-separated prop paths to values, array items by index (`items.0.title`), each checked against its field schema and the merged prop. Only the paths named are written, so name the narrowest one; write a whole list only to add, remove or reorder items, keeping the `__id` of each item that stays. Richtext paths take ProseMirror JSON. An asset or link path takes the whole prop as an id or null; a path into one (`image.id`) is refused.',
    ),
})

/** Requests one batch sends to the backend or a lookup at once. */
export const RESOLVE_CONCURRENCY = 4
const MAX_RICHTEXT_EDITS = 100
const MAX_RICHTEXT_BLOCKS = 200

const RichTextBlock = z
  .record(z.string(), z.unknown())
  .describe(
    "One top-level block node (paragraph, heading, bulletList, asset, a whole table, …), never a `doc` wrapper or bare text; copy the field's `example`.",
  )

const RichTextEdit = z.strictObject({
  action: z
    .enum(['replace', 'insert_before', 'insert_after', 'delete', 'append'])
    .describe(
      'What to do at `index`; `append` adds `content` at the end of the field.',
    ),
  index: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe(
      '0-based top-level block index as get_document reported it; required except for append. Indices in one op address the blocks as they are now.',
    ),
  expect: z
    .string()
    .min(1)
    .optional()
    .describe(
      'The current plain text of the block at `index`, or its leading part; on mismatch the batch is refused. Recommended for replace and delete.',
    ),
  content: z
    .union([
      RichTextBlock,
      z.array(RichTextBlock).min(1).max(MAX_RICHTEXT_BLOCKS),
    ])
    .optional()
    .describe('Block(s) to write; required except for delete.'),
})

const EditRichTextOp = z.strictObject({
  op: z.literal('edit_richtext'),
  node: NodeId,
  revision: Revision,
  path: z
    .string()
    .min(1)
    .describe(
      'Path of one richtext prop, with concrete array indices (`items.0.body`).',
    ),
  edits: z
    .array(RichTextEdit)
    .min(1)
    .max(MAX_RICHTEXT_EDITS)
    .describe(
      'Applied together to one field; only the addressed blocks change, so parallel human edits elsewhere survive. Prefer this over set_props once a field holds content.',
    ),
})

const SetNodeNameOp = z.strictObject({
  op: z.literal('set_node_name'),
  node: NodeId,
  name: z
    .string()
    .describe(
      'Label shown for this node in the editor’s layers panel; never rendered.',
    ),
})

const MoveOp = z.strictObject({
  op: z.literal('move'),
  node: NodeId,
  target: NodeId,
  position: z.enum(['before', 'after', 'inside']),
  slot: z
    .string()
    .optional()
    .describe('Slot name, when moving inside a component that has several.'),
})

const DeleteOp = z.strictObject({
  op: z.literal('delete'),
  node: NodeId,
})

const DuplicateOp = z.strictObject({
  op: z.literal('duplicate'),
  node: NodeId,
  ref: Ref.optional(),
})

const AddSymbolRefOp = z.strictObject({
  op: z.literal('add_symbol_ref'),
  parent: ParentId,
  symbol: z
    .string()
    .min(1)
    .describe(
      "Symbol tree row id, from find_documents with kind 'symbol'; the symbol's content stays in its own document.",
    ),
  name: z
    .string()
    .optional()
    .describe('Label for this reference in the layer tree. Cosmetic.'),
})

const SetDocumentMetaOp = z.strictObject({
  op: z.literal('set_document_meta'),
  revision: z
    .string()
    .optional()
    .describe(
      'The `metadataRevision` a document read reported; the batch is refused when the metadata changed since, and the result reports the next one. Leave out to write over any change.',
    ),
  patch: z
    .record(z.string(), z.unknown())
    .describe(
      'Metadata field names to whole values, per list_document_types; no dot paths. Its `references` fields take an id or null, like a component prop.',
    ),
})

export const EditOp = z.discriminatedUnion('op', [
  AddComponentOp,
  SetPropsOp,
  EditRichTextOp,
  SetNodeNameOp,
  MoveOp,
  DeleteOp,
  DuplicateOp,
  AddSymbolRefOp,
  SetDocumentMetaOp,
])

export type EditOp = z.infer<typeof EditOp>

export interface OpProblem {
  index: number
  op: string
  message: string
}

export type RichTextEditStep = z.infer<typeof RichTextEdit>

export function fieldBagOf(op: EditOp) {
  if (op.op === 'add_component') return op.props ?? null
  if (op.op === 'set_props' || op.op === 'set_document_meta') return op.patch
  return null
}

export function editContentBlocks(edit: RichTextEditStep) {
  if (edit.content === undefined) return []
  return Array.isArray(edit.content) ? edit.content : [edit.content]
}

export function writtenValuesOf(op: EditOp): unknown[] {
  if (op.op === 'edit_richtext') return op.edits.flatMap(editContentBlocks)
  return Object.values(fieldBagOf(op) ?? {})
}
