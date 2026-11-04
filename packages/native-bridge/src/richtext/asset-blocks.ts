import { toAnchor } from '@rblocks/core/internal/cms/assets/anchor.js'
import { richTextEditFeatures } from '@rblocks/core/internal/fields/controls/asset-edit-value.js'
import {
  ASSET_NODE_NAME,
  readAssetNodeAttrs,
  toCaption,
  toFlag,
  toImageOptions,
  toOverrides,
  toSwitch,
  toText,
} from '@rblocks/core/internal/tiptap/extensions/asset-attrs.js'
import { markerFromAssetNodeAttrs } from '@rblocks/core/internal/tiptap/extensions/asset-node.js'
import { selectedAssetNode } from '@rblocks/core/internal/tiptap/extensions/selected-asset-node.js'
import { resolveBlockAssetAccept } from '@rblocks/core/internal/tiptap/toolbar/capabilities/block-assets.js'

import type {
  AssetPlacement,
  NativeMessages,
  PayloadOutput,
  RichtextAssets,
} from '#protocol'

import type { FieldEditor } from './richtext-store.js'
import type { ToolField } from './tool-model.js'

type InsertRequest = PayloadOutput<NativeMessages, 'richtext.insertAsset'>
type EditRequest = PayloadOutput<NativeMessages, 'richtext.editAsset'>
type Changes = EditRequest['changes']
type Override = NonNullable<EditRequest['metadata']>

const ALL_KINDS: RichtextAssets['accept'] = ['image', 'video', 'other']

type BlockKind = RichtextAssets['blocks'][number]

function isBlockKind(kind: string): kind is BlockKind {
  return kind === 'image' || kind === 'video'
}

const NORMALIZERS: { [K in keyof Changes]-?: (value: unknown) => unknown } = {
  alt: toText,
  caption: toCaption,
  priority: toFlag,
  image: toImageOptions,
  watermark: toSwitch,
  watermarkPosition: toAnchor,
}

const IMAGE_ONLY = new Set<string>([
  'priority',
  'image',
  'watermark',
  'watermarkPosition',
])

/** What a field does with assets, as its toolbar and the image edit dialog offer it; null when it has no asset options. */
export function fieldAssets({
  singleBlock,
  assets,
}: ToolField): RichtextAssets | null {
  if (!assets) return null
  const { imageEdit, caption, overrides } = richTextEditFeatures(assets)
  return {
    blocks: singleBlock
      ? []
      : resolveBlockAssetAccept(assets).filter((kind) => isBlockKind(kind)),
    accept: assets.accept?.length ? [...assets.accept] : ALL_KINDS,
    imageEdit: imageEdit !== false,
    caption,
    overrideKeys: [...(overrides?.keys ?? [])],
  }
}

/** The placement of the asset block the selection is on; null while it is on none. */
export function selectedAsset(editor: FieldEditor): AssetPlacement | null {
  const selected = selectedAssetNode(editor)
  return selected ? markerFromAssetNodeAttrs(selected.attrs) : null
}

/** Places `asset` as a block after the selection, where the field places blocks of its kind. */
export function insertAsset(
  editor: FieldEditor,
  assets: RichtextAssets | null,
  { asset }: InsertRequest,
) {
  const placed =
    isBlockKind(asset.kind) && (assets?.blocks.includes(asset.kind) ?? false)
  return placed && editor.chain().focus().insertAsset(asset).run()
}

function blockPositions(editor: FieldEditor, id: string) {
  const positions: number[] = []
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === ASSET_NODE_NAME && node.attrs['id'] === id) {
      positions.push(pos)
    }
  })
  return positions
}

/** The block showing `id`: the selected one, else the only one in the field. */
function blockOf(editor: FieldEditor, id: string) {
  const selected = selectedAssetNode(editor)
  if (selected?.attrs.id === id) return selected
  const [pos, ...others] = blockPositions(editor, id)
  if (pos === undefined || others.length > 0) return null
  const node = editor.state.doc.nodeAt(pos)
  return node && { pos, attrs: readAssetNodeAttrs(node.attrs) }
}

/** Writes `metadata`'s keys onto the live override, dropping the reset ones. */
function mergedOverride(live: Override | null, metadata: Override) {
  const merged: Override = { ...live }
  for (const [key, value] of Object.entries(metadata)) {
    if (value === null) delete merged[key]
    else merged[key] = value
  }
  return toOverrides(merged)
}

function writtenAttrs(
  { changes, metadata }: EditRequest,
  live: ReturnType<typeof readAssetNodeAttrs>,
) {
  const isImage = live.kind === 'image'
  const attrs: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(changes)) {
    if (!isImage && IMAGE_ONLY.has(key)) continue
    attrs[key] = NORMALIZERS[key as keyof Changes](value)
  }
  if (metadata && isImage) {
    attrs['metadata'] = mergedOverride(live.metadata, metadata)
  }
  return attrs
}

/** Writes an image edit onto the block showing the asset, only the keys it changed; false when no block shows it. */
export function editAsset(editor: FieldEditor, request: EditRequest) {
  const block = blockOf(editor, request.id)
  if (!block) return false
  const attrs = writtenAttrs(request, block.attrs)
  if (Object.keys(attrs).length === 0) return false
  return editor
    .chain()
    .focus()
    .setNodeSelection(block.pos)
    .updateAttributes(ASSET_NODE_NAME, attrs)
    .run()
}

/** Shows the selected block's caption, which it inherits again, or hides it; false while no asset block is selected. */
export function showAssetCaption(editor: FieldEditor, shown: boolean) {
  if (!selectedAssetNode(editor)) return false
  return editor
    .chain()
    .focus()
    .updateAttributes(ASSET_NODE_NAME, { caption: shown ? null : false })
    .run()
}
