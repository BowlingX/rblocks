import type { AssetMetadataSchema } from '@rblocks/core/fields'

import { keepNumberBounds } from '@rblocks/core/schema'
import * as z from 'zod'

import { stubSchemaDefs } from './stub-defs.js'

export type McpAssetMetadataSchema = AssetMetadataSchema

export function projectAssetMetadataSchema(schema: McpAssetMetadataSchema) {
  return stubSchemaDefs(
    z.toJSONSchema(schema, { io: 'input', override: keepNumberBounds }),
  )
}
