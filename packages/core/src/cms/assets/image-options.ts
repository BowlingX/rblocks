import { z } from 'zod'

import type {
  ImageTransform,
  NormPoint,
  NormRect,
} from '#ui/image-editor/image-transform.js'

import {
  DEFAULT_IMAGE_TRANSFORM,
  FULL_RECT,
  focalPointInOutput,
  normalizePoint,
  normalizeRect,
  normalizeTransform,
  outputSize,
} from '#ui/image-editor/image-transform.js'

/** `$defs` key the per-value image options are emitted under by every JSON Schema consumer. */
export const ASSET_IMAGE_OPTIONS_SCHEMA_ID = 'AssetImageOptions'

/** Per-value image edits, stored sparsely: an absent key means untouched. */
export interface AssetImageOptions {
  /** Crop rectangle as 0..1 fractions of the source, before mirroring and rotation. Absent is the full frame. */
  crop?: NormRect
  /** Focal point as 0..1 fractions of the source. Absent is the centre of `crop`. */
  focus?: NormPoint
  /** Lets delivery pick the region and ignore `focus`, which is kept for a switch back. */
  smartFocus?: boolean
  /** Clockwise rotation in degrees. */
  rotate?: 90 | 180 | 270
  /** Mirrors the source horizontally, before the rotation. */
  flipH?: boolean
  /** Mirrors the source vertically, before the rotation. */
  flipV?: boolean
}

const FRACTION = z.number().min(0).max(1)

const cropSchema = z
  .object({ x: FRACTION, y: FRACTION, width: FRACTION, height: FRACTION })
  .refine((rect) => rect.x + rect.width <= 1 && rect.y + rect.height <= 1, {
    error: 'The crop rectangle must lie inside the image.',
  })

const pointSchema = z.object({ x: FRACTION, y: FRACTION })

// Strict, so a typo inside a prop is reported rather than silently stripped.
export const assetImageOptionsSchema = z
  .strictObject({
    crop: cropSchema
      .optional()
      .describe(
        'Region to keep, as 0..1 fractions of the source. Omit for the full frame.',
      ),
    focus: pointSchema
      .optional()
      .describe(
        'Point to keep in view when the crop is tighter than the slot, as 0..1 fractions of the source. Omit to centre it.',
      ),
    smartFocus: z
      .boolean()
      .optional()
      .describe('Let delivery pick the region of interest instead of `focus`.'),
    rotate: z
      .literal([90, 180, 270])
      .optional()
      .describe('Clockwise rotation in degrees.'),
    flipH: z.boolean().optional().describe('Mirror left to right.'),
    flipV: z.boolean().optional().describe('Mirror top to bottom.'),
  })
  .meta({ id: ASSET_IMAGE_OPTIONS_SCHEMA_ID })

export function cropCenter(crop: NormRect) {
  return { x: crop.x + crop.width / 2, y: crop.y + crop.height / 2 }
}

/**
 * Whether a focal point sits at the centre of its crop, which is what delivery
 * does with no gravity. Exact equality: `roundFraction` is the tolerance.
 */
export function isCentered(focus: NormPoint, crop: NormRect) {
  const center = normalizePoint(cropCenter(crop))
  return focus.x === center.x && focus.y === center.y
}

function isFullFrame(crop: NormRect) {
  return crop.x === 0 && crop.y === 0 && crop.width === 1 && crop.height === 1
}

/** The editor's total transform as the sparse stored shape. */
export function toStoredOptions(value: ImageTransform) {
  const { crop, focalPoint, focalMode, rotate, flipH, flipV } =
    normalizeTransform(value)
  const stored: AssetImageOptions = {}
  if (!isFullFrame(crop)) stored.crop = crop
  if (focalMode === 'smart') stored.smartFocus = true
  if (!isCentered(focalPoint, crop)) stored.focus = focalPoint
  if (rotate !== 0) stored.rotate = rotate
  if (flipH) stored.flipH = true
  if (flipV) stored.flipV = true
  return Object.keys(stored).length === 0 ? undefined : stored
}

/** The delivered pixel size: intrinsic until a crop or quarter turn changes it. */
export function outputSizeOf(
  options: AssetImageOptions | null | undefined,
  width: number | null,
  height: number | null,
) {
  if (!options || width == null || height == null) return { width, height }
  return outputSize(toEditorValue(options), { width, height })
}

/** Focal point as fractions of the delivered image; null when none is set or smart delivery owns the framing. */
export function focalPointOf(options: AssetImageOptions | null | undefined) {
  if (!options?.focus || options.smartFocus) return null
  return focalPointInOutput(toEditorValue(options))
}

function percent(fraction: number) {
  return `${(fraction * 100).toFixed(2)}%`
}

/** `object-position` for a delivered focal point; undefined leaves the browser's centre. */
export function objectPositionOf(focus: NormPoint | null | undefined) {
  return focus ? `${percent(focus.x)} ${percent(focus.y)}` : undefined
}

/** The stored shape back as the editor's total transform. */
export function toEditorValue(
  options?: AssetImageOptions | null,
): ImageTransform {
  if (!options) return DEFAULT_IMAGE_TRANSFORM
  const crop = options.crop ? normalizeRect(options.crop) : FULL_RECT
  return {
    crop,
    focalPoint: options.focus
      ? normalizePoint(options.focus)
      : normalizePoint(cropCenter(crop)),
    focalMode: options.smartFocus ? 'smart' : 'manual',
    rotate: options.rotate ?? 0,
    flipH: options.flipH ?? false,
    flipV: options.flipV ?? false,
  }
}
