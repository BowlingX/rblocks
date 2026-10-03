import * as z from 'zod'

/** `$defs` key the per-value image options are emitted under by every JSON Schema consumer. */
export const ASSET_IMAGE_OPTIONS_SCHEMA_ID = 'AssetImageOptions'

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
