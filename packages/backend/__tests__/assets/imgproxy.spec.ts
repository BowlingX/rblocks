import {
  type Anchor,
  imgproxyTransform,
  parseImgproxyOptions,
} from '@rblocks/core/cms/assets'
import { createHmac } from 'node:crypto'
import { afterEach, describe, expect, test } from 'vitest'

import { config } from '#config.js'
import {
  imgproxyFetchUrl,
  isImgproxyConfigured,
  renditionSigner,
} from '#lib/assets/imgproxy.js'

function signed(path: string, base = config.IMGPROXY_URL!): string {
  const signature = createHmac(
    'sha256',
    Buffer.from(config.IMGPROXY_KEY!, 'hex'),
  )
    .update(Buffer.from(config.IMGPROXY_SALT!, 'hex'))
    .update(path)
    .digest('base64url')
  return `${base.replace(/\/+$/u, '')}/${signature}${path}`
}

function source(storageKey: string): string {
  return Buffer.from(`s3://${config.S3_BUCKET}/${storageKey}`).toString(
    'base64url',
  )
}

const key = '2024/01/photo.png'

const plain = { storage_key: key, watermark: false, watermark_position: null }

function marked(position: Anchor | null = null) {
  return { storage_key: key, watermark: true, watermark_position: position }
}

function sign(
  options: string,
  asset: Parameters<typeof renditionSigner>[0] = plain,
  mode: Parameters<typeof renditionSigner>[1] = 'delivery',
) {
  const parsed = parseImgproxyOptions(options)!
  return renditionSigner(asset, mode, parsed)(parsed)
}

describe('renditionSigner without a watermark', () => {
  test('is configured in the test environment', () => {
    expect(isImgproxyConfigured()).toBe(true)
  })

  test('square fit + webp stays byte-compatible with the legacy signer', () => {
    expect(sign('rs:fit:640:640')).toBe(
      signed(`/rs:fit:640:640/f:webp/${source(key)}`),
    )
  })

  test('accepts transform builder modifiers', () => {
    const options = imgproxyTransform().resize({
      type: 'fit',
      width: 640,
      height: 640,
    }).modifiers
    expect(renditionSigner(plain, 'delivery')(options)).toBe(
      signed(`/rs:fit:640:640/f:webp/${source(key)}`),
    )
  })

  test('keeps an explicit format instead of the webp default', () => {
    expect(sign('rs:fill:1200:0/f:avif/q:70')).toBe(
      signed(`/rs:fill:1200:0/f:avif/q:70/${source(key)}`),
    )
  })

  test('defaults to webp with no options at all', () => {
    expect(sign('')).toBe(signed(`/f:webp/${source(key)}`))
  })

  test('never signs the wmp segment', () => {
    expect(sign('w:800/wmp:se')).toBe(signed(`/w:800/f:webp/${source(key)}`))
  })
})

describe('renditionSigner with a watermark', () => {
  function markAt(gravity: string) {
    const offset = config.ASSET_WATERMARK_OFFSET
    return `wm:${config.ASSET_WATERMARK_OPACITY}:${gravity}:${offset}:${offset}:${config.ASSET_WATERMARK_SCALE}/cb:${config.ASSET_WATERMARK_VERSION}`
  }

  test('appends wm and cb at the default position', () => {
    expect(sign('w:800', marked())).toBe(
      signed(`/w:800/f:webp/${markAt('noea')}/${source(key)}`),
    )
  })

  test('a placement position wins over the asset position, which wins over the default', () => {
    expect(sign('w:800/wmp:se', marked('sw'))).toContain('/wm:0.5:soea:')
    expect(sign('w:800', marked('sw'))).toContain('/wm:0.5:sowe:')
  })

  test('ignores positions outside the allowed ones', () => {
    expect(sign('w:800/wmp:n', marked('sw'))).toContain('/wm:0.5:sowe:')
    expect(sign('w:800/wmp:n', marked('e'))).toContain('/wm:0.5:noea:')
  })

  test('a placement switches the watermark off for a watermarked asset', () => {
    expect(sign('w:800/wmp:off', marked('sw'))).toBe(
      signed(`/w:800/f:webp/${source(key)}`),
    )
  })

  test('a placement switches the watermark on for an asset without one', () => {
    expect(sign('w:800/wmp:on')).toBe(
      signed(`/w:800/f:webp/${markAt('noea')}/${source(key)}`),
    )
    expect(sign('w:800/wmp:on:se')).toContain('/wm:0.5:soea:')
    expect(sign('w:800/wmp:on:n')).toContain('/wm:0.5:noea:')
    expect(sign('w:800/wmp:se')).toBe(signed(`/w:800/f:webp/${source(key)}`))
  })

  test('signing without a placement follows the asset', () => {
    const options = parseImgproxyOptions('w:800/wmp:off')!
    expect(renditionSigner(marked(), 'delivery')(options)).toBe(
      signed(`/w:800/f:webp/${markAt('noea')}/${source(key)}`),
    )
  })

  test('rasterizes an svg pass-through', () => {
    const url = sign('f:svg', marked())
    expect(url).toContain('/f:png/')
    expect(url).not.toContain('f:svg')
  })

  test('clean mode skips the watermark', () => {
    expect(sign('w:800', marked(), 'clean')).toBe(
      signed(`/w:800/f:webp/${source(key)}`),
    )
  })
})

describe('imgproxyFetchUrl', () => {
  const path = `/w:800/f:webp/${source(key)}`
  const url = signed(path)

  afterEach(() => {
    Object.assign(config, { IMGPROXY_INTERNAL_URL: undefined })
  })

  test('fetches the signed URL itself without an internal address', () => {
    expect(imgproxyFetchUrl(url)).toBe(url)
  })

  test('swaps the public origin for the internal address and keeps the signed path', () => {
    Object.assign(config, {
      IMGPROXY_INTERNAL_URL: 'http://imgproxy.railway.internal:8080/',
    })
    expect(imgproxyFetchUrl(url)).toBe(
      signed(path, 'http://imgproxy.railway.internal:8080'),
    )
    expect(imgproxyFetchUrl('https://elsewhere.test/x')).toBe(
      'https://elsewhere.test/x',
    )
  })
})
