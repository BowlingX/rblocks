import { SCOPE_BY_PERMISSION } from '@rblocks/core/auth-actions'
import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, test } from 'vitest'

import { ensureNativeAppClient } from '#lib/oauth-clients/ensure-client.js'
import { getStorage } from '#lib/storage/index.js'

import { bearerHeaders, nativeAppSignIn } from '../helpers/oauth.js'
import { openOwnerClient } from '../helpers/pg-session.js'
import {
  seedAssetRow,
  seedAssetVersion,
  uploadFixture,
} from '../helpers/storage.js'
import {
  createTestUser,
  getAuthPool,
  getTestApp,
  loginTestUser,
  setup,
  signedInUser,
} from '../helpers/utils.js'

setup()

beforeAll(() => ensureNativeAppClient(getAuthPool()))

type RequestHeaders = Record<string, string> | Headers

function downloadRequest(id: string, headers?: RequestHeaders, query = '') {
  return getTestApp().request(`/api/assets/${id}/download${query}`, {
    method: 'GET',
    headers,
  })
}

async function accessToken(scope?: string) {
  const { headers } = await signedInUser('asset-download')
  const tokens = await nativeAppSignIn(getTestApp(), headers, scope)
  return bearerHeaders(tokens.access_token)
}

async function expectAccessTokenGate(
  request: (headers: RequestHeaders) => Response | Promise<Response>,
  bytes: Buffer,
) {
  const res = await request(await accessToken())
  expect(res.status).toBe(200)
  expect(res.headers.get('cache-control')).toBe('private, no-store')
  expect(Buffer.from(await res.arrayBuffer())).toEqual(bytes)

  expect((await request(bearerHeaders('not-a-token'))).status).toBe(401)

  const withoutAssetRead = await accessToken(SCOPE_BY_PERMISSION.content_read)
  expect((await request(withoutAssetRead)).status).toBe(403)
}

describe('asset download route range support', () => {
  const assetId = randomUUID()
  const assetKey = `test/${assetId}.png`
  let bytes: Buffer
  let size: number
  let etag: string

  beforeAll(async () => {
    bytes = await uploadFixture(assetKey, 'tiny.png', 'image/png')
    size = bytes.length
    const stat = await getStorage().head(assetKey)
    etag = stat!.etag!

    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id: assetId,
      state: 'ready',
      storageKey: assetKey,
      contentType: 'image/png',
      sizeBytes: size,
      etag,
    })
  })

  test('bytes=0-7 returns a 206 prefix slice with full headers', async () => {
    const res = await downloadRequest(assetId, { range: 'bytes=0-7' })
    expect(res.status).toBe(206)
    expect(res.headers.get('content-range')).toBe(`bytes 0-7/${size}`)
    expect(res.headers.get('content-length')).toBe('8')
    expect(res.headers.get('accept-ranges')).toBe('bytes')
    expect(res.headers.get('etag')).toBe(etag)
    expect(res.headers.get('content-type')).toBe('image/png')
    expect(res.headers.get('content-disposition')).toBe(
      `attachment; filename="fixture-${assetId}"; filename*=UTF-8''fixture-${assetId}`,
    )
    expect(Buffer.from(await res.arrayBuffer())).toEqual(bytes.subarray(0, 8))
  })

  test('bytes=8- returns the 206 tail slice', async () => {
    const res = await downloadRequest(assetId, { range: 'bytes=8-' })
    expect(res.status).toBe(206)
    expect(res.headers.get('content-range')).toBe(`bytes 8-${size - 1}/${size}`)
    expect(res.headers.get('content-length')).toBe(String(size - 8))
    expect(Buffer.from(await res.arrayBuffer())).toEqual(bytes.subarray(8))
  })

  test('bytes=-4 returns the 206 suffix slice', async () => {
    const res = await downloadRequest(assetId, { range: 'bytes=-4' })
    expect(res.status).toBe(206)
    expect(res.headers.get('content-range')).toBe(
      `bytes ${size - 4}-${size - 1}/${size}`,
    )
    expect(res.headers.get('content-length')).toBe('4')
    expect(Buffer.from(await res.arrayBuffer())).toEqual(
      bytes.subarray(size - 4),
    )
  })

  test('out-of-bounds start and zero suffix return 416', async () => {
    const outOfBounds = await downloadRequest(assetId, {
      range: `bytes=${size}-`,
    })
    expect(outOfBounds.status).toBe(416)
    expect(outOfBounds.headers.get('content-range')).toBe(`bytes */${size}`)

    const zeroSuffix = await downloadRequest(assetId, { range: 'bytes=-0' })
    expect(zeroSuffix.status).toBe(416)
    expect(zeroSuffix.headers.get('content-range')).toBe(`bytes */${size}`)
  })

  test('a suffix range of an empty file returns 416', async () => {
    const emptyId = randomUUID()
    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id: emptyId,
      state: 'ready',
      storageKey: `test/${emptyId}.bin`,
      contentType: 'application/pdf',
      sizeBytes: 0,
      etag: 'empty',
    })

    const res = await downloadRequest(emptyId, { range: 'bytes=-5' })
    expect(res.status).toBe(416)
    expect(res.headers.get('content-range')).toBe('bytes */0')
  })

  test('multi-range and reversed ranges fall back to a full 200', async () => {
    const multi = await downloadRequest(assetId, { range: 'bytes=0-1,4-5' })
    expect(multi.status).toBe(200)
    expect(multi.headers.get('accept-ranges')).toBe('bytes')
    expect(Buffer.from(await multi.arrayBuffer())).toEqual(bytes)

    const reversed = await downloadRequest(assetId, { range: 'bytes=5-2' })
    expect(reversed.status).toBe(200)
    expect(Buffer.from(await reversed.arrayBuffer())).toEqual(bytes)
  })

  test('a matching if-none-match wins over range with a bodyless 304', async () => {
    const res = await downloadRequest(assetId, {
      range: 'bytes=0-7',
      'if-none-match': etag,
    })
    expect(res.status).toBe(304)
    expect((await res.arrayBuffer()).byteLength).toBe(0)
  })

  test('if-range gates the range on etag equality', async () => {
    const fresh = await downloadRequest(assetId, {
      range: 'bytes=0-7',
      'if-range': etag,
    })
    expect(fresh.status).toBe(206)
    expect(Buffer.from(await fresh.arrayBuffer())).toEqual(bytes.subarray(0, 8))

    const stale = await downloadRequest(assetId, {
      range: 'bytes=0-7',
      'if-range': '"stale"',
    })
    expect(stale.status).toBe(200)
    expect(Buffer.from(await stale.arrayBuffer())).toEqual(bytes)
  })

  test('a plain GET stays a full 200 and advertises accept-ranges', async () => {
    const res = await downloadRequest(assetId)
    expect(res.status).toBe(200)
    expect(res.headers.get('accept-ranges')).toBe('bytes')
    expect(res.headers.get('content-length')).toBe(String(size))
    expect(res.headers.get('etag')).toBe(etag)
    expect(res.headers.get('content-type')).toBe('image/png')
    expect(res.headers.get('cache-control')).toBe('public, no-cache')
    expect(res.headers.get('content-disposition')).toBe(
      `attachment; filename="fixture-${assetId}"; filename*=UTF-8''fixture-${assetId}`,
    )
    expect(Buffer.from(await res.arrayBuffer())).toEqual(bytes)
  })
})

describe('asset download route for watermarked assets', () => {
  const imageId = randomUUID()
  const imageKey = `test/${imageId}.png`
  const processingId = randomUUID()
  const videoId = randomUUID()
  const videoKey = `test/${videoId}.mp4`
  let imageBytes: Buffer
  let videoBytes: Buffer

  beforeAll(async () => {
    imageBytes = await uploadFixture(imageKey, 'tiny.png', 'image/png')
    videoBytes = await uploadFixture(videoKey, 'tiny.mp4', 'video/mp4')

    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id: imageId,
      state: 'ready',
      storageKey: imageKey,
      contentType: 'image/png',
      sizeBytes: imageBytes.length,
      watermark: true,
    })
    await seedAssetRow(owner.client, {
      id: processingId,
      state: 'processing',
      storageKey: `test/${processingId}.png`,
      contentType: 'image/png',
      sizeBytes: imageBytes.length,
      watermark: true,
    })
    await seedAssetRow(owner.client, {
      id: videoId,
      state: 'ready',
      storageKey: videoKey,
      contentType: 'video/mp4',
      sizeBytes: videoBytes.length,
      watermark: true,
    })
  })

  test('a watermarked image that is not ready answers 409', async () => {
    const res = await downloadRequest(processingId)
    expect(res.status).toBe(409)
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  test('a watermarked image never streams the original publicly', async () => {
    const res = await downloadRequest(imageId)
    expect(res.status).toBe(200)
    expect(Buffer.from(await res.arrayBuffer())).not.toEqual(imageBytes)
  })

  test('a watermarked video still streams', async () => {
    const res = await downloadRequest(videoId)
    expect(res.status).toBe(200)
    expect(Buffer.from(await res.arrayBuffer())).toEqual(videoBytes)
  })

  test('the original needs a session that may read assets', async () => {
    const anonymous = await downloadRequest(imageId, undefined, '?original=1')
    expect(anonymous.status).toBe(401)

    const user = await createTestUser('asset-download@test.com')
    const { headers } = await loginTestUser(user.id)
    const res = await downloadRequest(imageId, headers, '?original=1')
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('private, no-store')
    expect(Buffer.from(await res.arrayBuffer())).toEqual(imageBytes)
  })

  test('the original takes an access token that may read assets', async () => {
    await expectAccessTokenGate(
      (headers) => downloadRequest(imageId, headers, '?original=1'),
      imageBytes,
    )
  })
})

describe('asset version download route', () => {
  const assetId = randomUUID()
  const versionKey = `test/${assetId}-v1.jpg`
  let versionId: string
  let versionBytes: Buffer

  function versionRequest(asset: string, headers?: RequestHeaders) {
    return getTestApp().request(
      `/api/assets/${asset}/versions/${versionId}/download`,
      { method: 'GET', headers },
    )
  }

  beforeAll(async () => {
    versionBytes = await uploadFixture(versionKey, 'tiny.jpg', 'image/jpeg')

    await using owner = await openOwnerClient()
    await seedAssetRow(owner.client, {
      id: assetId,
      state: 'ready',
      storageKey: `test/${assetId}.png`,
      contentType: 'image/png',
      sizeBytes: 100,
    })
    versionId = await seedAssetVersion(owner.client, {
      assetId,
      version: 1,
      storageKey: versionKey,
      sizeBytes: versionBytes.length,
      replacedDaysAgo: 1,
    })
  })

  test('streams the file of a version to a session that may read assets', async () => {
    expect((await versionRequest(assetId)).status).toBe(401)

    const user = await createTestUser('asset-version-download@test.com')
    const { headers } = await loginTestUser(user.id)
    const res = await versionRequest(assetId, headers)
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('private, no-store')
    expect(res.headers.get('content-disposition')).toContain('version-1.png')
    expect(Buffer.from(await res.arrayBuffer())).toEqual(versionBytes)

    expect((await versionRequest(randomUUID(), headers)).status).toBe(404)
  })

  test('takes an access token that may read assets', async () => {
    await expectAccessTokenGate(
      (headers) => versionRequest(assetId, headers),
      versionBytes,
    )
  })
})
