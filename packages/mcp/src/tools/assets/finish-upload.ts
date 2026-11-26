import { ErrorCode } from '@rblocks/core/errors'
import * as z from 'zod'

import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import { refusalAs } from '#tools/failure-text.js'
import { jsonResult, ToolError } from '#tools/result.js'

import { AbortAssetUploadMutation } from './operations.js'
import { AssetStateResultSchema } from './result-schemas.js'
import {
  finalize,
  isSettled,
  progressReporter,
  readAssetState,
  waitForReady,
} from './upload-lifecycle.js'

const DESCRIPTION = [
  'Complete a presigned upload once the bytes are PUT, and wait until the asset',
  'is referenceable; also the way to keep waiting after upload_asset returned',
  'before processing finished. For an upload that replaces a file, the result',
  'is the replaced asset once it serves the new file. Pass `cancel` to abandon',
  'an upload whose bytes were never sent and free its slot.',
].join(' ')

const InputSchema = z.strictObject({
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

const NOT_PENDING =
  'This upload is not pending: it was finalized, cancelled or has expired, so there is nothing to cancel.'

const NO_BYTES =
  'Storage holds no complete file for this upload. PUT the bytes to the `url` upload_asset returned, with exactly its `headers`, then call this again; or pass `cancel`.'

/** The backend answers a missing file and a settled upload with one code and one text. */
const uploadStateAs = (message: string) =>
  refusalAs(ErrorCode.AssetUploadState, message)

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
        const data = await gql(AbortAssetUploadMutation, {
          assetId: input.assetId,
        }).catch(uploadStateAs(NOT_PENDING))
        if (data.abortAssetUpload?.asset?.state !== 'expired') {
          throw new ToolError(NOT_PENDING)
        }
        return jsonResult({ assetId: input.assetId, cancelled: true })
      }

      const report = progressReporter(ctx)

      // Finalizing is idempotent, but an asset already past `pending` must not go through it again.
      const current = await readAssetState(gql, input.assetId)
      if (current.state === 'expired') {
        throw new ToolError(
          'The upload expired or was cancelled; start a new upload_asset.',
        )
      }
      if (current.state === 'pending') {
        await finalize(gql, input.assetId).catch(uploadStateAs(NO_BYTES))
      }

      const state = await waitForReady(gql, input.assetId, report)
      return jsonResult({
        ...state,
        ...(isSettled(state)
          ? {}
          : { hint: 'Still processing. Call this again to wait further.' }),
      })
    },
  )
}
