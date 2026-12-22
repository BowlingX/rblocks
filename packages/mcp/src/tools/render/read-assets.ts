import { MAX_ASSET_DELIVERY_REQUESTS } from '@rblocks/core/cms/assets'
import { readAssetDelivery } from '@rblocks/core/cms/resolvers'
import * as z from 'zod'

import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import { jsonResult } from '#tools/result.js'

import { DeliveredAssetsSchema } from './target.js'
import { registerAppOnlyTool } from './ui-meta.js'

export const ReadAssetsInputSchema = z.strictObject({
  requests: z
    .array(z.strictObject({ id: z.uuid(), transform: z.string().optional() }))
    .max(MAX_ASSET_DELIVERY_REQUESTS),
  image: z
    .strictObject({
      widths: z.array(z.int().positive()).optional(),
      transform: z.string().optional(),
    })
    .optional(),
})

/** The preview app delivers assets as the caller this way, so ones only a draft places show too. */
export function registerReadAssetsTool(
  server: ToolServer,
  { gql }: { gql: GraphQLClient },
) {
  registerAppOnlyTool(
    server,
    'read_render_assets',
    {
      title: 'Read render assets',
      description:
        'Used by the preview app: delivers the images and files a preview shows. Not for the model.',
      inputSchema: ReadAssetsInputSchema,
      outputSchema: DeliveredAssetsSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ requests, image }) =>
      jsonResult(
        { assets: await readAssetDelivery(gql, requests, { image }) },
        'Assets delivered to the preview app.',
      ),
  )
}
