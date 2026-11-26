import { anchorSchema } from '@rblocks/core/cms/assets'
import * as z from 'zod'

import type {
  AssetCategory,
  AssetState as AssetStateName,
} from '#gql/graphql.js'

import { STAMP_SHAPE } from '#tools/stamps.js'

export const ASSET_CATEGORIES = [
  'image',
  'video',
  'other',
] as const satisfies AssetCategory[]

const ASSET_STATES = [
  'pending',
  'uploaded',
  'processing',
  'ready',
  'failed',
  'expired',
] as const satisfies AssetStateName[]

export const TreeResultSchema = z.object({
  nodeRowId: z
    .string()
    .describe(
      'Tree row of the library entry. Addresses the entry, never a prop.',
    ),
  name: z.string(),
  slugPath: z.string(),
  parentId: z.string().optional(),
  ...STAMP_SHAPE,
})

export type TreeResult = z.infer<typeof TreeResultSchema>

export const AssetResultSchema = TreeResultSchema.extend({
  assetId: z
    .string()
    .optional()
    .describe('The id an asset prop or a richtext asset node references.'),
  kind: z.enum(ASSET_CATEGORIES).optional(),
  state: z.enum(ASSET_STATES).optional(),
  contentType: z.string().optional(),
  originalFilename: z.string().optional(),
  altText: z.string().nullish(),
  caption: z.string().nullish(),
  watermark: z
    .boolean()
    .optional()
    .describe(
      'Whether delivered renditions of this image carry the watermark unless a placement sets its own `watermark`.',
    ),
  watermarkPosition: anchorSchema.nullish(),
  tags: z.array(z.string().nullable()).optional(),
  customMetadata: z.unknown().optional(),
  width: z.number().nullish(),
  height: z.number().nullish(),
  thumbhash: z.string().nullish(),
  durationSeconds: z.number().nullish(),
})

export type AssetResult = z.infer<typeof AssetResultSchema>

export const AssetStateSchema = z.object({
  assetId: z.string(),
  state: z.enum(ASSET_STATES).describe('Only `ready` can be referenced.'),
  ready: z.boolean(),
  errorReason: z.string().nullish(),
  replaces: z
    .string()
    .nullish()
    .describe(
      'On the upload of a replacement file: the asset whose file it becomes. Once it went through, the upload id answers with that asset.',
    ),
  contentType: z.string().nullish(),
  sizeBytes: z.number().nullish(),
  nodeRowId: z
    .string()
    .nullish()
    .describe('Tree row of the library entry, for find_usages and renames.'),
  width: z.number().nullish(),
  height: z.number().nullish(),
  thumbhash: z.string().nullish(),
  sha256: z.string().nullish(),
})

export const AssetStateResultSchema = AssetStateSchema.extend({
  hint: z
    .string()
    .optional()
    .describe('Set while the asset is still being processed.'),
})
