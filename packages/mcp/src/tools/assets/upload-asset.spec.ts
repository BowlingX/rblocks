import type { ServerContext } from '@modelcontextprotocol/server'

import { GraphQLRequestError } from '@rblocks/core/cms'
import { ErrorCode } from '@rblocks/core/errors'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import {
  answer,
  callTool,
  failure,
  recordingClient,
} from '#tools/__fixtures__/tool-harness.js'

import { fetchSource } from './fetch-source.js'
import {
  AbortAssetUploadMutation,
  AssetStateQuery,
  AssetUploadConfigQuery,
  CreateAssetReplacementUploadMutation,
  CreateAssetUploadMutation,
  FinalizeAssetUploadMutation,
} from './operations.js'
import { registerUploadAssetTool } from './upload-asset.js'

vi.mock('./fetch-source.js', () => ({ fetchSource: vi.fn() }))

const source = vi.mocked(fetchSource)
const put = vi.fn(() => Promise.resolve(new Response(null, { status: 200 })))

let client = recordingClient()

function uploadAsset(args: Record<string, unknown>, ctx?: ServerContext) {
  return callTool(
    (server) =>
      registerUploadAssetTool(server, {
        gql: client.gql,
        allowedHosts: ['cdn.example.com'],
      }),
    args,
    ctx,
  )
}

function progressContext() {
  const messages: string[] = []
  const ctx = {
    mcpReq: {
      _meta: { progressToken: 'tok' },
      notify: (notification: { params: { message: string } }) => {
        messages.push(notification.params.message)
        return Promise.resolve()
      },
    },
  } as unknown as ServerContext
  return { ctx, messages }
}

const limits = answer(AssetUploadConfigQuery, {
  assetUploadConfig: {
    acceptedTypes: [
      { mimeType: 'image/png', maxBytes: '1000' },
      { mimeType: 'image/svg+xml', maxBytes: '200' },
      { mimeType: 'video/mp4', maxBytes: '5000' },
      { mimeType: 'application/pdf', maxBytes: '500' },
    ],
  },
})

const created = answer(CreateAssetUploadMutation, {
  createAssetUpload: {
    method: 'PUT',
    url: 'https://storage.test/put',
    headers: { 'content-type': 'image/png', 'x-amz-acl': 'private', ttl: 60 },
    expiresAt: '2031-01-01T00:00:00Z',
    asset: { rowId: 'a1', state: 'pending' },
  },
})

const replacement = answer(CreateAssetReplacementUploadMutation, {
  createAssetReplacementUpload: {
    method: 'PUT',
    url: 'https://storage.test/put',
    headers: { 'content-type': 'image/png' },
    expiresAt: '2031-01-01T00:00:00Z',
    asset: { rowId: 'u1', state: 'pending' },
  },
})

const finalized = answer(FinalizeAssetUploadMutation, {
  finalizeAssetUpload: { asset: { rowId: 'a1', state: 'uploaded' } },
})

const aborted = answer(AbortAssetUploadMutation, {
  abortAssetUpload: { asset: { rowId: 'a1', state: 'expired' } },
})

function imageRow(
  state: 'processing' | 'ready',
  upload?: { rowId: string; replacesAssetId: string },
) {
  return {
    rowId: 'a1',
    replacesAssetId: null,
    ...upload,
    state,
    contentType: 'image/png',
    sizeBytes: '3',
    errorReason: null,
    assetTrees: { nodes: [{ rowId: 'n1' }] },
    width: 10,
    height: 20,
    thumbhash: 'th',
    sha256: 'sh',
  }
}

function imageState(...row: Parameters<typeof imageRow>) {
  return answer(AssetStateQuery, {
    assets: { nodes: [imageRow(...row)] },
    assetVersion: null,
  })
}

const promoted = answer(AssetStateQuery, {
  assets: { nodes: [] },
  assetVersion: { asset: imageRow('ready') },
})

const videoState = answer(AssetStateQuery, {
  assets: {
    nodes: [
      {
        rowId: 'a1',
        state: 'ready',
        contentType: 'video/mp4',
        sizeBytes: '3',
        errorReason: null,
        replacesAssetId: null,
        assetTrees: { nodes: [] },
        width: 640,
        height: 360,
      },
    ],
  },
  assetVersion: null,
})

const noAsset = answer(AssetStateQuery, {
  assets: { nodes: [] },
  assetVersion: null,
})

function graphqlError(code: string) {
  return new GraphQLRequestError('refused', 200, [{ message: code, code }])
}

function fetched(contentType: string | null, filename: string | null) {
  return { bytes: Buffer.from('abc'), contentType, filename }
}

function createCalls() {
  return client.sent.filter((call) =>
    call.query.includes('McpCreateAssetUpload'),
  )
}

beforeEach(() => {
  client = recordingClient()
  source.mockReset()
  vi.stubGlobal('fetch', put)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('upload_asset presigned mode: registers the upload and hands back the signed request', async () => {
  client.queue(limits, created)
  const result = await uploadAsset({
    contentType: 'image/png',
    sizeBytes: 3,
    filename: 'Hero Image.PNG',
    folder: 'f1',
    name: 'Hero',
  })
  expect(result.structuredContent).toEqual({
    assetId: 'a1',
    slug: 'hero-image.png',
    method: 'PUT',
    url: 'https://storage.test/put',
    headers: { 'content-type': 'image/png', 'x-amz-acl': 'private' },
    expiresAt: '2031-01-01T00:00:00Z',
    next: expect.stringContaining('finish_asset_upload'),
  })
  expect(client.operationNames()).toEqual([
    'McpAssetUploadConfig',
    'McpCreateAssetUpload',
  ])
  expect(client.lastCall().variables).toMatchObject({
    parentId: 'f1',
    slug: 'hero-image.png',
    name: 'Hero',
    filename: 'Hero Image.PNG',
    contentType: 'image/png',
    sizeBytes: '3',
  })
  expect(source).not.toHaveBeenCalled()
})

it('upload_asset presigned mode: needs the media type and the exact length without a source', async () => {
  const result = await uploadAsset({ contentType: 'image/png' })
  expect(result.isError).toBe(true)
  expect(result.content[0]?.text).toContain('sizeBytes')
  expect(client.sent).toEqual([])
})

it('upload_asset presigned mode: refuses a media type the project does not accept', async () => {
  client.queue(limits)
  const result = await uploadAsset({
    contentType: 'application/zip',
    sizeBytes: 3,
  })
  expect(result.isError).toBe(true)
  expect(result.content[0]?.text).toContain('not an accepted media type')
  expect(createCalls()).toHaveLength(0)
})

it('upload_asset presigned mode: retries a taken slug with a suffix', async () => {
  client.queue(limits, failure(graphqlError(ErrorCode.SlugConflict)), created)
  const result = await uploadAsset({
    contentType: 'image/png',
    sizeBytes: 3,
    filename: 'hero.png',
  })
  expect(result.isError).toBeUndefined()
  const slugs = createCalls().map((call) => call.variables['slug'])
  expect(slugs[0]).toBe('hero.png')
  expect(slugs[1]).toMatch(/^hero-[a-z0-9]{6}\.png$/u)
  expect(result.structuredContent?.['slug']).toBe(slugs[1])
})

it('upload_asset presigned mode: gives up after three slug attempts', async () => {
  const conflict = failure(graphqlError(ErrorCode.SlugConflict))
  client.queue(limits, conflict, conflict, conflict, created)
  const result = await uploadAsset({ contentType: 'image/png', sizeBytes: 3 })
  expect(result.isError).toBe(true)
  expect(createCalls()).toHaveLength(3)
})

it('upload_asset presigned mode: does not retry other failures', async () => {
  client.queue(limits, failure(graphqlError('FORBIDDEN')))
  const result = await uploadAsset({ contentType: 'image/png', sizeBytes: 3 })
  expect(result.isError).toBe(true)
  expect(createCalls()).toHaveLength(1)
})

it('upload_asset from a source URL: fetches, stores, finalizes and reports the ready asset', async () => {
  source.mockResolvedValue(fetched('image/png', 'pic.png'))
  client.queue(limits, created, finalized, imageState('ready'))
  const { ctx, messages } = progressContext()

  const result = await uploadAsset(
    { sourceUrl: 'https://cdn.example.com/pic.png' },
    ctx,
  )

  expect(result.structuredContent).toEqual({
    assetId: 'a1',
    slug: 'pic.png',
    state: 'ready',
    ready: true,
    errorReason: null,
    contentType: 'image/png',
    sizeBytes: 3,
    nodeRowId: 'n1',
    width: 10,
    height: 20,
    thumbhash: 'th',
    sha256: 'sh',
  })
  expect(source).toHaveBeenCalledWith(
    'https://cdn.example.com/pic.png',
    expect.objectContaining({
      maxBytes: 5000,
      allowedHosts: ['cdn.example.com'],
    }),
  )
  expect(put).toHaveBeenCalledWith('https://storage.test/put', {
    method: 'PUT',
    headers: { 'content-type': 'image/png', 'x-amz-acl': 'private' },
    body: new Uint8Array(Buffer.from('abc')),
  })
  expect(client.operationNames()).toEqual([
    'McpAssetUploadConfig',
    'McpCreateAssetUpload',
    'McpFinalizeAssetUpload',
    'McpAssetState',
  ])
  expect(messages).toEqual([
    'fetching the source',
    'uploading to storage',
    'finalizing',
  ])
})

it('upload_asset from a source URL: caps the transfer by the media type once it is known', async () => {
  source.mockResolvedValue(fetched('image/svg+xml', 'logo'))
  client.queue(limits, created, finalized, imageState('ready'))
  await uploadAsset({
    sourceUrl: 'https://cdn.example.com/logo',
    contentType: 'image/svg+xml',
  })
  const options = source.mock.calls[0]![1]
  expect(options.maxBytes).toBe(200)
  expect(options.refineCap?.('image/png')).toBe(1000)
  expect(options.refineCap?.('video/mp4')).toBe(5000)
  expect(options.refineCap?.('application/pdf')).toBe(500)
  expect(client.lastCall().variables).toBeDefined()
  expect(createCalls()[0]?.variables['filename']).toBe('logo.svg')
})

it('upload_asset from a source URL: refuses more parallel source uploads than the server buffers', async () => {
  const pending = Promise.withResolvers<never>()
  source.mockReturnValue(pending.promise)
  client.queue(limits, limits, limits, limits)
  const running = Array.from({ length: 4 }, () =>
    uploadAsset({ sourceUrl: 'https://cdn.example.com/pic.png' }),
  )
  await vi.waitFor(() => expect(source).toHaveBeenCalledTimes(4))

  const refused = await uploadAsset({
    sourceUrl: 'https://cdn.example.com/pic.png',
  })
  expect(refused.isError).toBe(true)
  expect(refused.content[0]?.text).toContain('presigned mode')

  pending.reject(new Error('stopped'))
  await Promise.all(running)
})

it('upload_asset from a source URL: asks for the media type when the source does not name one', async () => {
  source.mockResolvedValue(fetched(null, null))
  client.queue(limits)
  const result = await uploadAsset({ sourceUrl: 'https://cdn.example.com/x' })
  expect(result.isError).toBe(true)
  expect(result.content[0]?.text).toContain('pass `contentType`')
  expect(createCalls()).toHaveLength(0)
})

it('upload_asset from a source URL: aborts the upload when storage refuses the bytes', async () => {
  source.mockResolvedValue(fetched('image/png', 'pic.png'))
  put.mockResolvedValueOnce(new Response(null, { status: 500 }))
  client.queue(limits, created, aborted)
  const result = await uploadAsset({
    sourceUrl: 'https://cdn.example.com/pic.png',
  })
  expect(result.isError).toBe(true)
  expect(result.content[0]?.text).toContain('HTTP 500')
  expect(client.operationNames()).toContain('McpAbortAssetUpload')
  expect(client.operationNames()).not.toContain('McpFinalizeAssetUpload')
})

it('upload_asset from a source URL: polls until processing finishes', async () => {
  vi.useFakeTimers()
  source.mockResolvedValue(fetched('image/png', 'pic.png'))
  client.queue(
    limits,
    created,
    finalized,
    imageState('processing'),
    imageState('processing'),
    imageState('ready'),
  )
  const { ctx, messages } = progressContext()
  const pending = uploadAsset(
    { sourceUrl: 'https://cdn.example.com/pic.png' },
    ctx,
  )
  await vi.runAllTimersAsync()
  const result = await pending
  expect(result.structuredContent).toMatchObject({ ready: true })
  expect(result.structuredContent).not.toHaveProperty('hint')
  expect(messages.filter((m) => m.startsWith('processing'))).toEqual([
    'processing (processing)',
    'processing (processing)',
  ])
})

it('upload_asset from a source URL: hands over to finish_asset_upload when processing outlasts the wait', async () => {
  vi.useFakeTimers()
  source.mockResolvedValue(fetched('image/png', 'pic.png'))
  client.queue(limits, created, finalized)
  client.respondWith(imageState('processing'))
  const pending = uploadAsset({
    sourceUrl: 'https://cdn.example.com/pic.png',
  })
  await vi.runAllTimersAsync()
  const result = await pending
  expect(result.structuredContent).toMatchObject({
    ready: false,
    state: 'processing',
    hint: expect.stringContaining('finish_asset_upload'),
  })
  expect(
    client.operationNames().filter((name) => name === 'McpAssetState'),
  ).toHaveLength(9)
})

it('upload_asset from a source URL: reports a video by its dimensions only', async () => {
  source.mockResolvedValue(fetched('video/mp4', 'clip.mp4'))
  client.queue(limits, created, finalized, videoState)
  const result = await uploadAsset({
    sourceUrl: 'https://cdn.example.com/clip.mp4',
  })
  expect(result.structuredContent).toMatchObject({ width: 640, height: 360 })
  expect(result.structuredContent).not.toHaveProperty('thumbhash')
})

it('upload_asset from a source URL: fails when the registered asset cannot be read back', async () => {
  source.mockResolvedValue(fetched('image/png', 'pic.png'))
  client.queue(limits, created, finalized, noAsset)
  const result = await uploadAsset({
    sourceUrl: 'https://cdn.example.com/pic.png',
  })
  expect(result.isError).toBe(true)
  expect(result.content[0]?.text).toBe('No asset "a1".')
})

it('upload_asset replace: presigns the upload of a replacement file', async () => {
  client.queue(limits, replacement)
  const result = await uploadAsset({
    replace: 'a1',
    contentType: 'image/png',
    sizeBytes: 3,
    filename: 'new.png',
  })
  expect(result.structuredContent).toMatchObject({
    assetId: 'u1',
    replaces: 'a1',
    url: 'https://storage.test/put',
  })
  expect(result.structuredContent?.['slug']).toBeUndefined()
  expect(client.lastCall().variables).toEqual({
    assetId: 'a1',
    filename: 'new.png',
    contentType: 'image/png',
    sizeBytes: '3',
  })
})

it('upload_asset replace: reports the replaced asset once the upload is gone', async () => {
  vi.useFakeTimers()
  source.mockResolvedValue(fetched('image/png', 'new.png'))
  client.queue(
    limits,
    replacement,
    finalized,
    imageState('processing', { rowId: 'u1', replacesAssetId: 'a1' }),
    promoted,
  )
  const pending = uploadAsset({
    replace: 'a1',
    sourceUrl: 'https://cdn.example.com/new.png',
  })
  await vi.runAllTimersAsync()
  const result = await pending
  expect(result.structuredContent).toMatchObject({ assetId: 'a1', ready: true })
  expect(result.structuredContent).not.toHaveProperty('replaces')
  expect(client.lastCall().variables).toEqual({ assetId: 'u1' })
})

it('upload_asset replace: takes no folder or name', async () => {
  const result = await uploadAsset({
    replace: 'a1',
    folder: 'f1',
    contentType: 'image/png',
    sizeBytes: 3,
  })
  expect(result.isError).toBe(true)
  expect(result.content[0]?.text).toContain('`folder` and `name`')
  expect(client.sent).toEqual([])
})
