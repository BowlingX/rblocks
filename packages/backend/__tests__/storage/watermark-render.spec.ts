import type { Anchor } from '@rblocks/core/cms/assets'

import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { beforeAll, describe, expect, test } from 'vitest'

import { renditionSigner } from '#lib/assets/imgproxy.js'
import { relayImgproxy } from '#lib/assets/relay.js'
import { getStorage } from '#lib/storage/index.js'

import { ensureTestBucket } from '../helpers/storage.js'

const SIZE = 256
const storageKey = `test/${randomUUID()}.png`

async function uploadGreySquare() {
  await ensureTestBucket()
  const image = await sharp({
    create: { width: SIZE, height: SIZE, channels: 3, background: '#808080' },
  })
    .png()
    .toBuffer()
  const { url, headers } = await getStorage().presignUpload(
    storageKey,
    'image/png',
    image.length,
  )
  const response = await fetch(url, {
    method: 'PUT',
    headers,
    body: new Uint8Array(image),
  })
  if (!response.ok) throw new Error(`Upload answered ${response.status}`)
}

function renditionUrl(watermark: boolean, position: Anchor | null) {
  return renditionSigner(
    { storage_key: storageKey, watermark, watermark_position: position },
    'delivery',
  )(new Map([['f', 'f:png']]))
}

async function renderedPixels(watermark: boolean, position: Anchor | null) {
  const response = await fetch(renditionUrl(watermark, position))
  expect(response.status).toBe(200)
  return sharp(Buffer.from(await response.arrayBuffer()))
    .removeAlpha()
    .raw()
    .toBuffer()
}

function quadrant(pixels: Buffer, east: boolean, south: boolean) {
  const half = SIZE / 2
  const rows = []
  for (let y = south ? half : 0; y < (south ? SIZE : half); y += 1) {
    const start = (y * SIZE + (east ? half : 0)) * 3
    rows.push(pixels.subarray(start, start + half * 3))
  }
  return Buffer.concat(rows)
}

describe('imgproxy bakes the instance watermark', () => {
  beforeAll(uploadGreySquare)

  test('only into the corner the config and the asset ask for', async () => {
    const plain = await renderedPixels(false, null)
    const marked = await renderedPixels(true, null)
    const moved = await renderedPixels(true, 'sw')

    expect(quadrant(marked, true, false)).not.toEqual(
      quadrant(plain, true, false),
    )
    expect(quadrant(marked, false, true)).toEqual(quadrant(plain, false, true))
    expect(quadrant(moved, false, true)).not.toEqual(
      quadrant(plain, false, true),
    )
    expect(quadrant(moved, true, false)).toEqual(quadrant(plain, true, false))
  })

  test('under a relayed ETag that changes when the mark moves', async () => {
    const relay = async (position: Anchor, ifNoneMatch?: string) => {
      const response = await relayImgproxy(renditionUrl(true, position), {
        ifNoneMatch,
        cacheControl: 'private, no-cache',
        fallbackContentType: 'image/png',
      })
      await response.body?.cancel()
      return response
    }
    const etag = (await relay('ne')).headers.get('etag')!

    expect((await relay('sw', etag)).status).toBe(200)
    expect((await relay('ne', etag)).status).toBe(304)
  })
})
