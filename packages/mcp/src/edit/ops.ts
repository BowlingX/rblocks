import { z } from 'zod'

const NodeId = z.string().min(1)

/**
 * Nodes may live only at `root` or inside a slot — a component with none
 * declared cannot hold children, and a subtree parked under one is dropped by
 * every renderer while still being emitted by the serializer.
 */
const ParentId = z
  .string()
  .min(1)
  .describe(
    '`root`, a slot id in the form `${nodeId}:${slotName}`, or `@${ref}:${slotName}` naming the `ref` of an EARLIER add_component in this same batch.',
  )

const Ref = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/u)
  .describe(
    'Alias for the node this op creates, so later ops in the same batch can address its slots as `@<ref>:<slotName>` without knowing the generated id. Defined once per batch, usable only by ops after this one, and echoed back under `created`.',
  )

const AddComponentOp = z.object({
  op: z.literal('add_component'),
  parent: ParentId,
  type: z.string().min(1).describe('Component type from list_components.'),
  ref: Ref.optional(),
  seedDefaultSlots: z
    .union([z.boolean(), z.array(z.string()).min(1)])
    .optional()
    .describe(
      'False creates this component with every declared slot EMPTY, skipping the child nodes `defaultSlots` seeds; an array of slot names empties only those and leaves the rest seeded. Defaults to true, so children this batch adds land after the seeded example content.',
    ),
  props: z
    .record(z.string(), z.unknown())
    .optional()
    .describe(
      'Prop names to whole values — not paths, so nest an object rather than writing `a.b`. Asset and link props take an id here too; describe_component lists them under `references`.',
    ),
})

const SetPropsOp = z.object({
  op: z.literal('set_props'),
  node: NodeId,
  patch: z
    .record(z.string(), z.unknown())
    .describe(
      'Dot-separated prop paths to values, each checked against the schema of the field it names AND against the value the patch would leave behind; array items take a concrete index, as in `items.0.title`. Richtext paths take ProseMirror JSON. An asset or link path takes the whole prop as an id — `"<id>"`, or null to clear it — and the reference is built server-side from the resolved row; a path INTO one, as in `image.id`, is refused.',
    ),
})

const RichTextBlock = z
  .record(z.string(), z.unknown())
  .describe(
    "One top-level block node (paragraph, heading, bulletList, asset, …) — never a `doc` wrapper and never bare text. Copy node shapes from the field's `example` in describe_component.",
  )

const RichTextEdit = z.object({
  action: z
    .enum(['replace', 'insert_before', 'insert_after', 'delete', 'append'])
    .describe(
      'What to do at `index`: swap the block for `content`, place `content` around it, remove it, or (append) add `content` at the end of the field.',
    ),
  index: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe(
      'Top-level block position in the field, 0-based, exactly as get_document reported it. Required for every action except append. All indices in one op address the blocks as they are NOW — edits never shift each other.',
    ),
  expect: z
    .string()
    .min(1)
    .optional()
    .describe(
      'Guard: the current plain text of the block at `index`, or its leading part (whitespace-collapsed comparison). On mismatch the whole batch is refused and nothing changes — re-read the document and re-derive the edit. Strongly recommended for replace and delete.',
    ),
  content: z
    .union([RichTextBlock, z.array(RichTextBlock).min(1)])
    .optional()
    .describe(
      'Block(s) to write. Required for replace, insert_before, insert_after and append; forbidden for delete.',
    ),
})

const EditRichTextOp = z.object({
  op: z.literal('edit_richtext'),
  node: NodeId,
  path: z
    .string()
    .min(1)
    .describe(
      'Dot-separated path of ONE richtext prop, as a set_props path would name it — concrete numeric array indices, as in `items.0.body`.',
    ),
  edits: z
    .array(RichTextEdit)
    .min(1)
    .describe(
      'Applied together to the same field. Only the addressed blocks change; every other block stays byte-identical, so edits a human makes elsewhere in the field at the same time survive. Prefer this over rewriting a whole field with set_props whenever the field already holds content.',
    ),
})

const SetNodeNameOp = z.object({
  op: z.literal('set_node_name'),
  node: NodeId,
  name: z
    .string()
    .describe(
      'Label for this node in the editor’s layers panel, replacing the component type shown by default. Editorial only — it never reaches the rendered page.',
    ),
})

const MoveOp = z.object({
  op: z.literal('move'),
  node: NodeId,
  target: z.string().min(1),
  position: z.enum(['before', 'after', 'inside']),
  slot: z
    .string()
    .optional()
    .describe('Slot name, when moving inside a component that has several.'),
})

const DeleteOp = z.object({
  op: z.literal('delete'),
  node: NodeId,
})

const DuplicateOp = z.object({
  op: z.literal('duplicate'),
  node: NodeId,
})

const AddSymbolRefOp = z.object({
  op: z.literal('add_symbol_ref'),
  parent: ParentId,
  symbol: z
    .string()
    .min(1)
    .describe(
      "Symbol tree row id, from find_documents with kind 'symbol'. The reference stores only this id — the symbol's content stays in its own document and is resolved on every read.",
    ),
  name: z
    .string()
    .optional()
    .describe('Label for this reference in the layer tree. Cosmetic.'),
})

const SetDocumentMetaOp = z.object({
  op: z.literal('set_document_meta'),
  patch: z
    .record(z.string(), z.unknown())
    .describe('Document metadata fields, per the document type schema.'),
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

export type RichTextEditStep = z.infer<typeof RichTextEdit>

/** The props an op writes, whether supplied at creation or patched later — they reach the same fields. */
export function propBagOf(op: EditOp): Record<string, unknown> | null {
  if (op.op === 'add_component') return op.props ?? null
  if (op.op === 'set_props') return op.patch
  return null
}

export function editContentBlocks(
  edit: RichTextEditStep,
): Record<string, unknown>[] {
  if (edit.content === undefined) return []
  return Array.isArray(edit.content) ? edit.content : [edit.content]
}

/** The blocks an edit_richtext op inserts — what embedded-asset resolution must cover. */
export function richTextEditContents(op: EditOp): unknown[] {
  if (op.op !== 'edit_richtext') return []
  return op.edits.flatMap(editContentBlocks)
}
