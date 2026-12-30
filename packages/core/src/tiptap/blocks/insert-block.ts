import type {
  Node as PMNode,
  NodeType,
  ResolvedPos,
  Schema,
} from '@tiptap/pm/model'
import type { EditorState } from '@tiptap/pm/state'

import { type Editor, isNodeEmpty } from '@tiptap/core'
import { createTable } from '@tiptap/extension-table'
import { NodeSelection, Selection, TextSelection } from '@tiptap/pm/state'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  RichTextTablesMeta,
  SingleBlockConfig,
} from '#schema'

import { ASSET_NODE_NAME } from '#tiptap/extensions/asset-attrs.js'
import { resolveEnabledFeatures } from '#tiptap/schema'
import { liveEditor } from '#tiptap/toolbar-model/live-editor.js'
import { resolveBlockAssetAccept } from '#tiptap/toolbar/capabilities/block-assets.js'

const TEXT_KINDS = [
  'paragraph',
  'heading1',
  'heading2',
  'heading3',
  'bulletList',
  'orderedList',
  'blockquote',
  'codeBlock',
] as const

const BLOCK_KINDS = ['image', 'video', 'table', ...TEXT_KINDS] as const

export type TextKind = (typeof TEXT_KINDS)[number]

export type BlockKind = (typeof BLOCK_KINDS)[number]

export type NewBlock =
  | { kind: 'image' | 'video'; id: string }
  | { kind: 'table'; rows: number; columns: number; header: boolean }
  | { kind: TextKind }

/** What a field takes, as its schema has it. */
export interface BlockField {
  singleBlock?: SingleBlockConfig | null | undefined
  features?: RichTextFieldMeta['features'] | undefined
  assets?: RichTextAssetsMeta | null | undefined
  tables?: RichTextTablesMeta | null | undefined
}

/** In the order to offer them; none for a field of one block. */
export function insertableBlocks({
  singleBlock,
  features,
  assets,
  tables,
}: BlockField): BlockKind[] {
  if (singleBlock) return []
  const enabled = resolveEnabledFeatures(features)
  const kinds = new Set<BlockKind>([
    ...resolveBlockAssetAccept(assets),
    'paragraph',
  ])
  if (tables) kinds.add('table')
  if (enabled.heading) {
    for (const level of [1, 2, 3] as const) kinds.add(`heading${level}`)
  }
  for (const kind of [
    'bulletList',
    'orderedList',
    'blockquote',
    'codeBlock',
  ] as const) {
    if (enabled[kind]) kinds.add(kind)
  }
  return BLOCK_KINDS.filter((kind) => kinds.has(kind))
}

function textBlock(schema: Schema, kind: TextKind): PMNode | null {
  const level = /^heading(\d)$/u.exec(kind)?.[1]
  const type = schema.nodes[level ? 'heading' : kind]
  return type?.createAndFill(level ? { level: Number(level) } : null) ?? null
}

function nodeOf(schema: Schema, block: NewBlock) {
  switch (block.kind) {
    case 'image':
    case 'video':
      return (
        schema.nodes[ASSET_NODE_NAME]?.create({
          id: block.id,
          kind: block.kind,
        }) ?? null
      )
    case 'table':
      return createTable(schema, block.rows, block.columns, block.header)
    default:
      return textBlock(schema, block.kind)
  }
}

/** Between two blocks of the node around `$at` at `depth`, before its child `index`. */
interface Place {
  readonly $at: ResolvedPos
  readonly depth: number
  readonly index: number
}

/** The depth of the innermost node around `$at` that takes a `type`: an asset goes into any, other blocks into cells. */
function depthTaking($at: ResolvedPos, type: NodeType) {
  for (let depth = $at.depth; depth > 0; depth--) {
    const node = $at.node(depth)
    const index = $at.indexAfter(depth)
    const isHolder = type.name === ASSET_NODE_NAME || node.type.spec.isolating
    if (isHolder && node.canReplaceWith(index, index, type)) return depth
  }
  return 0
}

function placeFor(
  { doc, selection: { $to, ranges } }: EditorState,
  { type }: PMNode,
  index?: number,
): Place | null {
  if (index !== undefined) {
    return index <= doc.childCount
      ? { $at: doc.resolve(0), depth: 0, index }
      : null
  }
  // Several selected cells have no one place among them.
  const depth = ranges.length > 1 ? 0 : depthTaking($to, type)
  return { $at: $to, depth, index: $to.indexAfter(depth) }
}

/** The one at the caret, or above the place named. */
function emptyBlockBefore({ $at, depth, index }: Place, type: NodeType) {
  const parent = $at.node(depth)
  const before = index > 0 ? parent.child(index - 1) : null
  return before?.type.name === 'paragraph' &&
    isNodeEmpty(before) &&
    parent.canReplaceWith(index - 1, index, type)
    ? before
    : null
}

/**
 * Adds `block` before the document's block `index`, or after the selection's, in
 * the place of an empty paragraph above it. False when the field does not take it.
 */
export function insertBlock(
  editor: Editor | null,
  field: BlockField,
  block: NewBlock,
  index?: number,
): boolean {
  const live = liveEditor(editor)
  if (!live || !insertableBlocks(field).includes(block.kind)) return false
  const { state, schema } = live
  const node = nodeOf(schema, block)
  const place = node && placeFor(state, node, index)
  if (!place) return false
  const { tr } = state
  const replaced = emptyBlockBefore(place, node.type)
  const end = place.$at.posAtIndex(place.index, place.depth)
  const start = replaced ? end - replaced.nodeSize : end
  const isLast = place.depth === 0 && place.index === state.doc.childCount
  const needsLineAfter = isLast && (node.isAtom || block.kind === 'table')
  const line = needsLineAfter && schema.nodes['paragraph']?.create()
  tr.replaceWith(start, end, line ? [node, line] : [node])
  tr.setSelection(
    node.isAtom
      ? NodeSelection.create(tr.doc, start)
      : ((TextSelection.findFrom(tr.doc.resolve(start), 1, true) ??
          Selection.near(tr.doc.resolve(start))) as Selection),
  )
  live.view.dispatch(tr.scrollIntoView())
  return true
}
