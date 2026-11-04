import { isEqual, pick } from 'es-toolkit'

import type { Anchor } from '#cms/assets/anchor.js'
import type { AssetMetadataOverride } from '#fields/asset/types.js'
import type { ImageTransform } from '#ui/image-editor/image-transform.js'

import { toStoredOptions } from '#cms/assets/image-options.js'
import { isOverrideValue } from '#fields/asset/overrides.js'
import { DEFAULT_IMAGE_TRANSFORM } from '#ui/image-editor/image-transform.js'

/**
 * What the image dialog edits: the geometry the editor works in, plus the
 * per-placement values beside it. A UI aggregate: each part is stored on its
 * own key.
 */
export interface ImageEditValue {
  transform: ImageTransform
  alt: string | null
  /** `null` inherits the caption, `false` shows none. */
  caption: string | false | null
  priority: boolean
  /** `null` shows the watermark when the asset does. */
  watermark: boolean | null
  /** `null` keeps the watermark where the asset places it. */
  watermarkPosition: Anchor | null
  metadata: AssetMetadataOverride | null
}

export const EMPTY_IMAGE_EDIT: ImageEditValue = {
  transform: DEFAULT_IMAGE_TRANSFORM,
  alt: null,
  caption: null,
  priority: false,
  watermark: null,
  watermarkPosition: null,
  metadata: null,
}

/** Trims an alt input; empty means "no override", never "decorative". */
export function normalizeAlt(raw: string) {
  return raw.trim() || null
}

/** Trims a caption override; blank text inherits. */
export function normalizeCaption(raw: string | false | null) {
  return typeof raw === 'string' ? raw.trim() || null : raw
}

/** `previous` with the values of `keys` written over it: a blank or non-scalar value resets its key; null once no key is left. */
export function editedOverride(
  values: Record<string, unknown> | undefined,
  previous: AssetMetadataOverride | null,
  keys: readonly string[],
) {
  const merged = { ...previous }
  for (const key of keys) {
    const next = values?.[key]
    if (next !== '' && isOverrideValue(next)) merged[key] = next
    else delete merged[key]
  }
  return Object.keys(merged).length === 0 ? null : merged
}

/** The edit as the keys a placement stores; an untouched geometry stores no `image`. */
export function toStoredEdit(edit: ImageEditValue) {
  return {
    image: toStoredOptions(edit.transform) ?? null,
    ...pick(edit, [
      'alt',
      'caption',
      'priority',
      'watermark',
      'watermarkPosition',
      'metadata',
    ]),
  }
}

export type StoredEdit = ReturnType<typeof toStoredEdit>

/** Whether applying `next` would change anything, so Apply can stay a no-op. */
export function isSameEdit(next: ImageEditValue, previous: ImageEditValue) {
  return isEqual(toStoredEdit(next), toStoredEdit(previous))
}
