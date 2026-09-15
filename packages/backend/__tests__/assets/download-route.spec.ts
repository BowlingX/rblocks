import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, test } from 'vitest'

import { getStorage } from '#lib/storage/index.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import { seedAssetRow, uploadFixture } from '../helpers/storage.js'
import { getTestApp, setup } from '../helpers/utils.js'

setup()

function downloadRequest(id: string, headers?: Record<string, string>) {
  return getTestApp().request(`/api/assets/${id}/download`, {
    method: 'GET',
    headers,
  })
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
    expect(res.headers.get('cache-control')).toBe('public, max-age=3600')
    expect(res.headers.get('content-disposition')).toBe(
      `attachment; filename="fixture-${assetId}"; filename*=UTF-8''fixture-${assetId}`,
    )
    expect(Buffer.from(await res.arrayBuffer())).toEqual(bytes)
  })
})
