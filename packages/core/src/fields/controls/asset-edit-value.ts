import { isEqual } from 'es-toolkit'

import type { Anchor, AssetImageOptions, AssetKind } from '#cms/assets'
import type { ImageEditFeatures, ImageEditValue } from '#cms/assets/image-edit'
import type { StoredEdit } from '#cms/assets/image-edit/image-edit-value.js'
import type { RichTextAssetsMeta } from '#schema'

import { toEditorValue } from '#cms/assets'
import { toStoredEdit } from '#cms/assets/image-edit/image-edit-value.js'

import type { AssetFieldValue, AssetMetadataOverride } from '../asset/types.js'

/** What the dialog reads, held alike by a stored marker and a richtext node. */
export interface ImagePlacement {
  kind: AssetKind
  alt?: string | null
  caption?: string | null
  priority?: boolean | null
  image?: AssetImageOptions | null
  watermark?: boolean | null
  watermarkPosition?: Anchor | null
  metadata?: AssetMetadataOverride | null
}

/** What the image dialog offers for a richtext field's assets; a `figure` implies the caption. */
export function richTextEditFeatures(
  assets: RichTextAssetsMeta | null | undefined,
) {
  return {
    imageEdit: assets?.imageEdit,
    caption: assets?.caption === true || assets?.figure === true,
    overrides: assets?.overrides,
  }
}

/** Whether the dialog has anything to offer beyond what every image carries. */
export function offersImageEdit({
  imageEdit,
  caption,
  overrides,
}: ImageEditFeatures) {
  return imageEdit !== false || caption === true || !!overrides
}

/** The placement as the dialog's working shape. */
export function toImageEditValue(placement: ImagePlacement): ImageEditValue {
  const isImage = placement.kind === 'image'
  return {
    transform: toEditorValue(isImage ? placement.image : null),
    alt: placement.alt ?? null,
    caption: placement.caption ?? null,
    priority: isImage && placement.priority === true,
    watermark: (isImage ? placement.watermark : null) ?? null,
    watermarkPosition: (isImage && placement.watermarkPosition) || null,
    metadata: (isImage && placement.metadata) || null,
  }
}

/** Carries the keys the dialog changed or reset onto the placement's current override, so a concurrent edit of another key survives. */
function mergeMetadata(
  live: AssetMetadataOverride | null | undefined,
  previous: AssetMetadataOverride | null,
  next: AssetMetadataOverride | null,
) {
  const merged = { ...live }
  for (const key of Object.keys({ ...previous, ...next })) {
    const value = next?.[key]
    if (value === previous?.[key]) continue
    if (value === undefined) delete merged[key]
    else merged[key] = value
  }
  return Object.keys(merged).length === 0 ? null : merged
}

/**
 * The stored keys an edit changed, as they are written: a cleared key is an
 * explicit `null` (or `false`), because an omitted key leaves the stored one in
 * place wherever the write merges. Empty when nothing changed.
 */
export function diffImageEdit(
  previous: ImageEditValue,
  next: ImageEditValue,
  liveMetadata?: AssetMetadataOverride | null,
) {
  const diff: Partial<StoredEdit> = {}
  const stored = toStoredEdit(next)
  const before = toStoredEdit(previous)
  for (const key of Object.keys(stored) as (keyof StoredEdit)[]) {
    if (!isEqual(stored[key], before[key])) {
      Object.assign(diff, { [key]: stored[key] })
    }
  }
  if ('metadata' in diff) {
    diff.metadata = mergeMetadata(
      liveMetadata,
      previous.metadata,
      next.metadata,
    )
  }
  return diff
}

/** Writes what `edit` changed since `previous` onto the live marker; returns the same object when nothing changed. */
export function applyEditToMarker(
  marker: AssetFieldValue,
  edit: ImageEditValue,
  previous = toImageEditValue(marker),
) {
  const diff = diffImageEdit(previous, edit, marker.metadata)
  return Object.keys(diff).length === 0 ? marker : { ...marker, ...diff }
}
