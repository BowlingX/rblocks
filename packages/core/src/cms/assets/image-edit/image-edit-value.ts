import { isEqual } from 'es-toolkit'

import type { ImageTransform } from '#ui/image-editor/image-transform.js'

import {
  DEFAULT_IMAGE_TRANSFORM,
  normalizeTransform,
} from '#ui/image-editor/image-transform.js'

/**
 * What the image dialog edits: the geometry the editor works in, plus the two
 * per-placement scalars beside it. A UI aggregate, not a stored shape: each
 * part is stored on its own key.
 */
export interface ImageEditValue {
  transform: ImageTransform
  alt: string | null
  priority: boolean
}

export const EMPTY_IMAGE_EDIT: ImageEditValue = {
  transform: DEFAULT_IMAGE_TRANSFORM,
  alt: null,
  priority: false,
}

/** Trims an alt input; empty means "no override", never "decorative". */
export function normalizeAlt(raw: string) {
  return raw.trim() || null
}

/** Whether applying `next` would change anything, so Apply can stay a no-op. */
export function isSameEdit(next: ImageEditValue, previous: ImageEditValue) {
  return (
    next.alt === previous.alt &&
    next.priority === previous.priority &&
    // Quantised first, so noise below the grid step compares equal.
    isEqual(
      normalizeTransform(next.transform),
      normalizeTransform(previous.transform),
    )
  )
}
