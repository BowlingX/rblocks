import { isEqual } from 'es-toolkit'

import type { Anchor } from '#cms/assets/anchor.js'
import type { AssetMetadataOverride } from '#fields/asset/types.js'
import type { ImageTransform } from '#ui/image-editor/image-transform.js'

import {
  DEFAULT_IMAGE_TRANSFORM,
  normalizeTransform,
} from '#ui/image-editor/image-transform.js'

/**
 * What the image dialog edits: the geometry the editor works in, plus the
 * per-placement values beside it. A UI aggregate: each part is stored on its
 * own key.
 */
export interface ImageEditValue {
  transform: ImageTransform
  alt: string | null
  /** `null` inherits the caption, `''` shows none. */
  caption: string | null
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

/** Trims a caption override, keeping `''` (none) apart from `null` (inherit). */
export function normalizeCaption(raw: string | null) {
  return raw && (raw.trim() || null)
}

/** Whether applying `next` would change anything, so Apply can stay a no-op. */
export function isSameEdit(next: ImageEditValue, previous: ImageEditValue) {
  return (
    next.alt === previous.alt &&
    next.caption === previous.caption &&
    next.priority === previous.priority &&
    next.watermark === previous.watermark &&
    next.watermarkPosition === previous.watermarkPosition &&
    isEqual(next.metadata, previous.metadata) &&
    // Quantised first, so noise below the grid step compares equal.
    isEqual(
      normalizeTransform(next.transform),
      normalizeTransform(previous.transform),
    )
  )
}
