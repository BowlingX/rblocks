import type { ImageEditFeatures } from '@rblocks/core/internal/cms/assets/image-edit/index.js'
import type { AssetMetadataOverride } from '@rblocks/core/internal/fields/asset/types.js'

import {
  editedOverride,
  isSameEdit,
  normalizeAlt,
  normalizeCaption,
} from '@rblocks/core/internal/cms/assets/image-edit/image-edit-value.js'
import { assetImageOptionsSchema } from '@rblocks/core/internal/cms/assets/image-options-schema.js'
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
import { writeEdit } from '@rblocks/core/internal/tiptap/toolbar/edit-image-target.js'
import { roundFraction } from '@rblocks/core/internal/utils/fraction.js'
import { mapValues, pick } from 'es-toolkit'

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

type AssetBlock = NonNullable<ReturnType<typeof selectedAssetNode>>

const cropSchema = assetImageOptionsSchema.shape.crop

function refuse(message: string): never {
  throw new BridgeError({ code: 'rejected', message })
}

function liesInside(crop: Crop) {
  return cropSchema.safeParse(mapValues(crop, roundFraction)).success
}

function refuseUnoffered(
  { image, ...changes }: Changes,
  isImage: boolean,
  { imageEdit, caption }: ImageEditFeatures,
) {
  if ('caption' in changes && !caption) {
    refuse('The field offers no caption of its own.')
  }
  if (!isImage) return
  if (image && imageEdit === false) refuse('The field offers no image edits.')
  if (image?.crop && !liesInside(image.crop)) {
    refuse('The crop rectangle must lie inside the image.')
  }
}

function normalized(changes: Changes): Changes {
  const { alt, caption } = changes
  return {
    ...changes,
    ...('alt' in changes && { alt: normalizeAlt(alt ?? '') }),
    ...('caption' in changes && { caption: normalizeCaption(caption ?? null) }),
  }
}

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
  { attrs }: AssetBlock,
  { changes, metadata }: EditRequest,
  features: ImageEditFeatures,
) {
  const isImage = attrs.kind === 'image'
  refuseUnoffered(changes, isImage, features)
  const next = toImageEditValue({ ...attrs, ...normalized(changes) })
  if (metadata && isImage) {
    next.metadata = editedMetadata(next.metadata, metadata, features)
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

function blockOf(editor: FieldEditor, id: string) {
  const selected = selectedAssetNode(editor)
  if (selected?.attrs.id === id) return selected
  const blocks: AssetBlock[] = []
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === ASSET_NODE_NAME && node.attrs['id'] === id) {
      blocks.push({ pos, attrs: readAssetNodeAttrs(node.attrs) })
    }
  })
  return blocks.length === 1 ? blocks[0] : null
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
  const next = editedValue(block, request, assets?.edit ?? {})
  if (!isSameEdit(next, previous)) {
    writeEdit(
      editor,
      { pos: block.pos, element: null, id: request.id, value: previous },
      next,
    )
  }
  return true
}
