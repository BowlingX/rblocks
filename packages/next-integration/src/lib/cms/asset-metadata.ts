import { createAssetField } from '@rblocks/core/fields'
import { field } from '@rblocks/core/schema'
import { z } from 'zod'

export const assetMetadataSchema = z.object({
  copyright: field.string({ label: 'Copyright' }).optional(),
})

export const asset = createAssetField(assetMetadataSchema)
