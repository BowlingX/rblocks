import { createAssetField } from '@rblocks/core/fields'
import { field } from '@rblocks/core/schema'

export const assetMetadataSchema = field.object({
  copyright: field.string({ label: 'Copyright' }).optional(),
})

export const asset = createAssetField(assetMetadataSchema)
