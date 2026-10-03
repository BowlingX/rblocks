import * as z from 'zod'

import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import { jsonResult } from '#tools/result.js'

import { AbortAssetUploadMutation } from './operations.js'
import { AssetStateResultSchema } from './result-schemas.js'
import {
  finalize,
  progressReporter,
  readAssetState,
  waitForReady,
} from './upload-lifecycle.js'

const DESCRIPTION = [
  'Complete a presigned upload once the bytes are PUT, and wait until the asset',
  'is referenceable; also the way to keep waiting after upload_asset returned',
  'before processing finished. Pass `cancel` to abandon an upload whose bytes',
  'were never sent and free its slot.',
].join(' ')

const InputSchema = z.object({
  assetId: z.string().describe('Asset id reported by upload_asset.'),
  cancel: z
    .boolean()
    .optional()
    .describe('Abandon the upload rather than completing it.'),
})

const OutputSchema = z.union([
  AssetStateResultSchema,
  z.object({ assetId: z.string(), cancelled: z.literal(true) }),
])

export function registerFinishUploadTool(
  server: ToolServer,
  gql: GraphQLClient,
) {
  server.registerTool(
    'finish_asset_upload',
    {
      title: 'Finish asset upload',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    async (input, ctx) => {
      if (input.cancel) {
        await gql(AbortAssetUploadMutation, { assetId: input.assetId })
        return jsonResult({ assetId: input.assetId, cancelled: true })
      }

      const report = progressReporter(ctx)

      // Finalizing is idempotent, but an asset already past `pending` must not go through it again.
      const current = await readAssetState(gql, input.assetId)
      if (current.state === 'pending') await finalize(gql, input.assetId)

      const state = await waitForReady(gql, input.assetId, report)
      return jsonResult({
        ...state,
        ...(state.ready || state.state === 'failed'
          ? {}
          : { hint: 'Still processing. Call this again to wait further.' }),
      })
    },
  )
}
