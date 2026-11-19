import { ErrorCode } from '@rblocks/core/errors'
import { beforeEach, expect, it } from 'vitest'

import {
  answer,
  callTool,
  recordingClient,
  refused,
} from '#tools/__fixtures__/tool-harness.js'

import { registerFinishUploadTool } from './finish-upload.js'
import { AssetStateQuery } from './operations.js'

let client = recordingClient()

const finishUpload = (args: Record<string, unknown>) =>
  callTool((server) => registerFinishUploadTool(server, client.gql), args)

const pending = answer(AssetStateQuery, {
  assets: {
    nodes: [
      {
        __typename: 'VideoAsset',
        rowId: 'a1',
        state: 'pending',
        contentType: 'video/mp4',
        sizeBytes: null,
        errorReason: null,
        assetTrees: { nodes: [] },
        width: null,
        height: null,
      },
    ],
  },
})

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
