import type { ImageEditFeatures } from '@rblocks/core/internal/cms/assets/image-edit/index.js'
import type { AssetMetadataOverride } from '@rblocks/core/internal/fields/asset/types.js'

import {
  editedOverride,
  type ImageEditValue,
  normalizeAlt,
  normalizeCaption,
} from '@rblocks/core/internal/cms/assets/image-edit/image-edit-value.js'
import { toEditorValue } from '@rblocks/core/internal/cms/assets/image-options.js'
import {
  richTextEditFeatures,
  toImageEditValue,
} from '@rblocks/core/internal/fields/controls/asset-edit-value.js'
import {
  ASSET_NODE_NAME,
  readAssetNodeAttrs,
} from '@rblocks/core/internal/tiptap/extensions/asset-attrs.js'
import { markerFromAssetNodeAttrs } from '@rblocks/core/internal/tiptap/extensions/asset-node.js'
import { selectedAssetNode } from '@rblocks/core/internal/tiptap/extensions/selected-asset-node.js'
import { resolveBlockAssetAccept } from '@rblocks/core/internal/tiptap/toolbar/capabilities/block-assets.js'
import { editedAssetAttrs } from '@rblocks/core/internal/tiptap/toolbar/edit-image-target.js'
import { FRACTION_PRECISION } from '@rblocks/core/internal/utils/fraction.js'
import { pick } from 'es-toolkit'

import type {
  AssetPlacement,
  NativeMessages,
  PayloadOutput,
  RichtextAssets,
} from '#protocol'

import { BridgeError } from '#transport'

import type { FieldAssets, FieldEditor } from './richtext-store.js'
import type { ToolField } from './tool-model.js'

type InsertRequest = PayloadOutput<NativeMessages, 'richtext.insertAsset'>
type EditRequest = PayloadOutput<NativeMessages, 'richtext.editAsset'>
type Changes = EditRequest['changes']
type Override = NonNullable<EditRequest['metadata']>
type Crop = NonNullable<NonNullable<Changes['image']>['crop']>

const ALL_KINDS: RichtextAssets['accept'] = ['image', 'video', 'other']

type BlockKind = RichtextAssets['blocks'][number]

function isBlockKind(kind: string): kind is BlockKind {
  return kind === 'image' || kind === 'video'
}

function refuse(message: string): never {
  throw new BridgeError({ code: 'rejected', message })
}

function onGrid(fraction: number) {
  return Math.round(fraction * FRACTION_PRECISION)
}

function liesInside({ x, y, width, height }: Crop) {
  return (
    onGrid(x) + onGrid(width) <= FRACTION_PRECISION &&
    onGrid(y) + onGrid(height) <= FRACTION_PRECISION
  )
}

function editedTransform(
  image: Changes['image'],
  { imageEdit }: ImageEditFeatures,
) {
  if (image && imageEdit === false) refuse('The field offers no image edits.')
  if (image?.crop && !liesInside(image.crop)) {
    refuse('The crop rectangle must lie inside the image.')
  }
  return toEditorValue(image)
}

function editedCaption(
  caption: Changes['caption'],
  { caption: offered }: ImageEditFeatures,
) {
  if (!offered) refuse('The field offers no caption of its own.')
  return normalizeCaption(caption ?? null)
}

const EDITS: {
  [K in keyof Changes]-?: (
    value: Changes[K],
    features: ImageEditFeatures,
  ) => Partial<ImageEditValue>
} = {
  alt: (alt) => ({ alt: normalizeAlt(alt ?? '') }),
  caption: (caption, features) => ({
    caption: editedCaption(caption, features),
  }),
  priority: (priority) => ({ priority: priority === true }),
  image: (image, features) => ({
    transform: editedTransform(image, features),
  }),
  watermark: (watermark) => ({ watermark: watermark ?? null }),
  watermarkPosition: (position) => ({ watermarkPosition: position ?? null }),
}

const IMAGE_ONLY = new Set<string>([
  'priority',
  'image',
  'watermark',
  'watermarkPosition',
])

function editedMetadata(
  previous: AssetMetadataOverride | null,
  metadata: Override,
  { overrides }: ImageEditFeatures,
) {
  const keys = Object.keys(metadata)
  const offered = new Set(overrides?.keys)
  const foreign = keys.filter((key) => !offered.has(key))
  if (foreign.length > 0) {
    refuse(`The field does not let a placement override ${foreign.join(', ')}.`)
  }
  const next = editedOverride(metadata, previous, keys)
  if (overrides?.schema.safeParse(pick(next ?? {}, keys)).success === false) {
    refuse(
      `The override of ${keys.join(', ')} does not fit the field's schema.`,
    )
  }
  return next
}

function editedValue(
  previous: ImageEditValue,
  isImage: boolean,
  { changes, metadata }: EditRequest,
  features: ImageEditFeatures,
) {
  const next = { ...previous }
  for (const [key, value] of Object.entries(changes)) {
    if (isImage || !IMAGE_ONLY.has(key)) {
      Object.assign(next, EDITS[key as keyof Changes](value as never, features))
    }
  }
  if (metadata && isImage) {
    next.metadata = editedMetadata(previous.metadata, metadata, features)
  }
  return next
}

/** What a field does with assets, as its toolbar and the image edit dialog offer it. */
export function fieldAssets({ singleBlock, assets }: ToolField): FieldAssets {
  const edit = richTextEditFeatures(assets)
  const announced = assets && {
    blocks: singleBlock
      ? []
      : resolveBlockAssetAccept(assets).filter((kind) => isBlockKind(kind)),
    accept: assets.accept?.length ? [...assets.accept] : ALL_KINDS,
    imageEdit: edit.imageEdit !== false,
    caption: edit.caption,
    overrideKeys: [...(edit.overrides?.keys ?? [])],
  }
  return { announced: announced ?? null, edit }
}

/** The placement of the asset block the selection is on; null while it is on none. */
export function selectedAsset(editor: FieldEditor): AssetPlacement | null {
  const selected = selectedAssetNode(editor)
  return selected ? markerFromAssetNodeAttrs(selected.attrs) : null
}

/** Places `asset` as a block after the selection, where the field places blocks of its kind. */
export function insertAsset(
  editor: FieldEditor,
  assets: FieldAssets | null,
  { asset }: InsertRequest,
) {
  const placed =
    isBlockKind(asset.kind) &&
    (assets?.announced?.blocks.includes(asset.kind) ?? false)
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

function blockOf(editor: FieldEditor, id: string) {
  const selected = selectedAssetNode(editor)
  if (selected?.attrs.id === id) return selected
  const [pos, ...others] = blockPositions(editor, id)
  if (pos === undefined || others.length > 0) return null
  const node = editor.state.doc.nodeAt(pos)
  return node && { pos, attrs: readAssetNodeAttrs(node.attrs) }
}

/**
 * Writes an image edit onto the block showing the asset as the image edit
 * dialog does, only the keys it changed; false when no block shows it. Throws
 * `rejected` for an edit the field does not offer or a crop outside the image.
 */
export function editAsset(
  editor: FieldEditor,
  assets: FieldAssets | null,
  request: EditRequest,
) {
  const block = blockOf(editor, request.id)
  if (!block) return false
  const previous = toImageEditValue(block.attrs)
  const isImage = block.attrs.kind === 'image'
  const next = editedValue(previous, isImage, request, assets?.edit ?? {})
  const attrs = editedAssetAttrs(previous, next, block.attrs.metadata)
  if (Object.keys(attrs).length > 0) {
    editor
      .chain()
      .focus()
      .setNodeSelection(block.pos)
      .updateAttributes(ASSET_NODE_NAME, attrs)
      .run()
  }
  return true
}
