import { ErrorCode } from '@rblocks/core/errors'
import { beforeEach, expect, it } from 'vitest'

import {
  answer,
  callTool,
  recordingClient,
  refused,
} from '#tools/__fixtures__/tool-harness.js'

import { registerFinishUploadTool } from './finish-upload.js'
import { AssetStateQuery, FinalizeAssetUploadMutation } from './operations.js'

let client = recordingClient()

const finishUpload = (args: Record<string, unknown>) =>
  callTool((server) => registerFinishUploadTool(server, client.gql), args)

function videoState(row: {
  state: 'pending' | 'failed'
  errorReason?: 'mime_mismatch'
  replacesAssetId?: string
}) {
  return answer(AssetStateQuery, {
    assets: {
      nodes: [
        {
          rowId: 'a1',
          contentType: 'video/mp4',
          sizeBytes: null,
          errorReason: null,
          replacesAssetId: null,
          assetTrees: { nodes: [] },
          width: null,
          height: null,
          ...row,
        },
      ],
    },
    assetVersion: null,
  })
}

const pending = videoState({ state: 'pending' })

const wrongState = refused(ErrorCode.AssetUploadState)

beforeEach(() => {
  client = recordingClient()
})

it('finish_asset_upload: asks for the bytes when storage holds no complete file', async () => {
  client.queue(pending, wrongState)
  const result = await finishUpload({ assetId: 'a1' })
  expect(result.isError).toBe(true)
  expect(result.content[0]?.text).toContain('PUT the bytes')
})

it('finish_asset_upload: says an upload that is not pending cannot be cancelled', async () => {
  client.queue(wrongState)
  const result = await finishUpload({ assetId: 'a1', cancel: true })
  expect(result.isError).toBe(true)
  expect(result.content[0]?.text).toContain('not pending')
})

it('finish_asset_upload: reports why the upload of a replacement failed', async () => {
  client.queue(
    videoState({ state: 'pending', replacesAssetId: 'live' }),
    answer(FinalizeAssetUploadMutation, {
      finalizeAssetUpload: { asset: { rowId: 'a1', state: 'uploaded' } },
    }),
    videoState({
      state: 'failed',
      errorReason: 'mime_mismatch',
      replacesAssetId: 'live',
    }),
  )
  const result = await finishUpload({ assetId: 'a1' })
  expect(result.structuredContent).toMatchObject({
    assetId: 'a1',
    ready: false,
    errorReason: 'mime_mismatch',
    replaces: 'live',
  })
})

it('finish_asset_upload: answers with the replaced asset for an upload that already went through', async () => {
  client.respondWith(
    answer(AssetStateQuery, {
      assets: { nodes: [] },
      assetVersion: {
        asset: {
          rowId: 'live',
          state: 'ready',
          contentType: 'application/pdf',
          sizeBytes: '9',
          errorReason: null,
          replacesAssetId: null,
          assetTrees: { nodes: [{ rowId: 'n1' }] },
        },
      },
    }),
  )
  const result = await finishUpload({ assetId: 'a1' })
  expect(result.structuredContent).toMatchObject({
    assetId: 'live',
    ready: true,
    nodeRowId: 'n1',
  })
  expect(client.operationNames()).toEqual(['McpAssetState', 'McpAssetState'])
})
