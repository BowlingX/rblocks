import { imgproxyTransform } from '@rblocks/core/cms/assets'
import { createHmac } from 'node:crypto'
import { describe, expect, test } from 'vitest'

import { config } from '#config.js'
import { isImgproxyConfigured, renditionSigner } from '#lib/assets/imgproxy.js'

const STORAGE_KEY = '2024/06/hero.png'

function fitSquare(size: number) {
  return imgproxyTransform().resize({
    type: 'fit',
    width: size,
    height: size,
  }).modifiers
}

function buildImgproxyUrl(
  storageKey: string,
  options: Parameters<ReturnType<typeof renditionSigner>>[0],
) {
  const source = {
    storage_key: storageKey,
    watermark: false,
    watermark_position: null,
  }
  return renditionSigner(source, 'delivery')(options)!
}

function imgproxyBase(): string {
  return config.IMGPROXY_URL!.replace(/\/+$/u, '')
}

function splitUrl(url: string): { signature: string; path: string } {
  const [signature, ...segments] = url
    .slice(imgproxyBase().length + 1)
    .split('/')
  return { signature: signature!, path: `/${segments.join('/')}` }
}

function recomputeSignature(path: string): string {
  return createHmac('sha256', Buffer.from(config.IMGPROXY_KEY!, 'hex'))
    .update(Buffer.from(config.IMGPROXY_SALT!, 'hex'))
    .update(path)
    .digest('base64url')
}

describe('renditionSigner', () => {
  test('imgproxy is configured in the test environment', () => {
    expect(isImgproxyConfigured()).toBe(true)
  })

  test('builds a signed fit-resize webp url under the imgproxy base', () => {
    const url = buildImgproxyUrl(STORAGE_KEY, fitSquare(640))

    expect(url.startsWith(`${imgproxyBase()}/`)).toBe(true)
    const { signature, path } = splitUrl(url)
    const source = Buffer.from(
      `s3://${config.S3_BUCKET}/${STORAGE_KEY}`,
    ).toString('base64url')
    expect(path).toBe(`/rs:fit:640:640/f:webp/${source}`)
    expect(url).toBe(`${imgproxyBase()}/${signature}${path}`)
  })

  test('embeds the s3 source as reversible base64url', () => {
    const url = buildImgproxyUrl(STORAGE_KEY, fitSquare(640))

    const encoded = splitUrl(url).path.split('/').at(-1)!
    expect(encoded).toMatch(/^[\w-]+$/u)
    expect(Buffer.from(encoded, 'base64url').toString()).toBe(
      `s3://${config.S3_BUCKET}/${STORAGE_KEY}`,
    )
  })

  test('signs the salted path with the hex-decoded key', () => {
    const url = buildImgproxyUrl(STORAGE_KEY, fitSquare(640))

    const { signature, path } = splitUrl(url)
    expect(signature).toMatch(/^[\w-]+$/u)
    expect(signature).toBe(recomputeSignature(path))
  })

  test('honors the fill resize mode', () => {
    const url = buildImgproxyUrl(
      STORAGE_KEY,
      imgproxyTransform().resize({ type: 'fill', width: 320, height: 180 })
        .modifiers,
    )

    const { signature, path } = splitUrl(url)
    expect(path.startsWith('/rs:fill:320:180/f:webp/')).toBe(true)
    expect(signature).toBe(recomputeSignature(path))
  })
})
