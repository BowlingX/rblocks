import { isEqual } from 'es-toolkit'

import type { AssetImageOptions, AssetKind } from '#cms/assets'
import type { ImageEditValue } from '#cms/assets/image-edit'

import { toEditorValue, toStoredOptions } from '#cms/assets'

import type { AssetFieldValue } from '../asset/types.js'

/** What the dialog reads, held alike by a stored marker and a richtext node. */
export interface ImagePlacement {
  kind: AssetKind
  width?: number | null
  height?: number | null
  alt?: string | null
  priority?: boolean | null
  image?: AssetImageOptions | null
}

/** The placement as the dialog's working shape. */
export function toImageEditValue(placement: ImagePlacement) {
  const isImage = placement.kind === 'image'
  return {
    transform: toEditorValue(isImage ? placement.image : null),
    alt: placement.alt ?? null,
    priority: isImage && placement.priority === true,
  }
}

/** The placement's own dimensions, or null when the snapshot predates them. */
export function intrinsicSizeOf(placement: ImagePlacement) {
  const { width, height } = placement
  return width && height && width > 0 && height > 0 ? { width, height } : null
}

function sameEditedMarker(a: AssetFieldValue, b: AssetFieldValue) {
  return (
    (a.alt ?? null) === (b.alt ?? null) &&
    (a.priority ?? false) === (b.priority ?? false) &&
    isEqual(a.image ?? null, b.image ?? null)
  )
}

/**
 * Writes `value` under `key`. A key that was set before is cleared with
 * `cleared` rather than omitted, because an omitted key leaves the stored one
 * in place wherever the write merges.
 */
function assign<K extends 'image' | 'alt' | 'priority'>(
  next: AssetFieldValue,
  key: K,
  value: AssetFieldValue[K] | undefined,
  cleared: AssetFieldValue[K],
) {
  const previous = next[key]
  if (value !== undefined) next[key] = value
  else if (previous != null && previous !== false) next[key] = cleared
  else delete next[key]
}

/**
 * Writes an edit back onto the marker, clearing what it returned to its
 * default. Returns the same object when nothing changed, so the caller can
 * skip the write.
 */
export function applyEditToMarker(
  marker: AssetFieldValue,
  edit: ImageEditValue,
) {
  const next: AssetFieldValue = { ...marker }

  assign(next, 'image', toStoredOptions(edit.transform), null)
  assign(next, 'alt', edit.alt || undefined, null)
  assign(next, 'priority', edit.priority || undefined, false)

  return sameEditedMarker(next, marker) ? marker : next
}
