import * as z from 'zod'

import { anchorSchema } from '#cms/assets/anchor-schema.js'
import { assetImageOptionsSchema } from '#cms/assets/image-options-schema.js'

import {
  ASSET_ALT_MAX_LENGTH,
  ASSET_CAPTION_MAX_LENGTH,
} from './control-names.js'
import { assetMetadataOverrideSchema } from './overrides.js'

export const assetAltSchema = z.string().min(1).max(ASSET_ALT_MAX_LENGTH)

/** A placement's caption: text replaces the inherited one and `false` shows none. */
export const assetCaptionSchema = z.union([
  z.string().min(1).max(ASSET_CAPTION_MAX_LENGTH),
  z.literal(false),
])

/** What an author may set on one placement of an asset, beside its id. */
export const assetPlacementSchema = z.object({
  alt: assetAltSchema
    .nullish()
    .describe(
      "Alt text for this placement only. Beats the field's `map`, which beats the asset's own alt text.",
    ),
  caption: assetCaptionSchema
    .nullish()
    .describe(
      "Caption for this placement only: text replaces the field's `map` and the asset's caption, `false` shows none, `null` or absent inherits.",
    ),
  priority: z
    .boolean()
    .optional()
    .describe(
      'Marks an above-the-fold image, so delivery loads it eagerly at high priority. Images only.',
    ),
  image: assetImageOptionsSchema
    .nullish()
    .describe(
      'Crop, focal point and orientation for this placement only. Images only.',
    ),
  watermark: z
    .boolean()
    .nullish()
    .describe(
      '`true` shows and `false` hides the watermark for this placement whatever the asset says; `null` or absent follows the asset. Images only.',
    ),
  watermarkPosition: anchorSchema
    .nullish()
    .describe(
      'Where the watermark sits for this placement while it shows; a position the server does not allow falls back to the default. Images only.',
    ),
  metadata: assetMetadataOverrideSchema
    .nullish()
    .describe(
      "Overrides of the field's `overridable` asset metadata keys for this placement only. Images only.",
    ),
})

/** The same keys as a richtext asset node stores them, where a cleared flag is `null`. */
export const assetNodePlacementSchema = assetPlacementSchema.extend({
  priority: z.boolean().nullish(),
})
