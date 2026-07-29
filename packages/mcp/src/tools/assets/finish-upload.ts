import { z } from 'zod'

import type { GraphQLClient } from '../../graphql/client.js'
import type { ToolServer } from '../guard.js'

import { jsonResult } from '../result.js'
import { AbortAssetUploadMutation } from './operations.js'
import { AssetStateResultSchema } from './result-schemas.js'
import {
  finalize,
  progressReporter,
  readAssetState,
  waitForReady,
} from './upload-lifecycle.js'

const DESCRIPTION = [
  'Complete an upload started by upload_asset in its presigned mode, once the',
  'bytes have been PUT, and wait for the asset to become referenceable.',
  'Also the way to keep waiting when upload_asset returned before processing',
  'finished — calling it on an asset already uploaded simply reports the',
  'current state.',
  'Pass `cancel` instead to abandon an upload whose bytes were never sent,',
  'which frees the pending-upload slot it holds.',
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

      // Finalizing is idempotent, but an asset already past `pending` must not
      // be pushed through it again.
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
