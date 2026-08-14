import { isEqual } from 'es-toolkit'

import type { ImageEditValue } from '#cms/assets/image-edit'

import { toEditorValue, toStoredOptions } from '#cms/assets'

import type { AssetFieldValue } from '../asset/types.js'

import { imageOptionsOf } from '../asset/helpers.js'

/** The stored marker as the dialog's working shape. */
export function toImageEditValue(marker: AssetFieldValue) {
  return {
    transform: toEditorValue(imageOptionsOf(marker)),
    alt: marker.alt ?? null,
    priority: marker.kind === 'image' && marker.priority === true,
  }
}

/** The marker's own dimensions, or null when the snapshot predates them. */
export function intrinsicSizeOf(marker: AssetFieldValue) {
  const { width, height } = marker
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
