import {
  imgproxyTransform,
  parseImgproxyOptions,
} from '@rblocks/core/cms/assets'
import { createHmac } from 'node:crypto'
import { describe, expect, test } from 'vitest'

import { config } from '#config.js'
import { buildImgproxyUrl, isImgproxyConfigured } from '#lib/assets/imgproxy.js'

function signed(path: string): string {
  const signature = createHmac(
    'sha256',
    Buffer.from(config.IMGPROXY_KEY!, 'hex'),
  )
    .update(Buffer.from(config.IMGPROXY_SALT!, 'hex'))
    .update(path)
    .digest('base64url')
  return `${config.IMGPROXY_URL!.replace(/\/+$/u, '')}/${signature}${path}`
}

function source(storageKey: string): string {
  return Buffer.from(`s3://${config.S3_BUCKET}/${storageKey}`).toString(
    'base64url',
  )
}

describe('buildImgproxyUrl', () => {
  const key = '2024/01/photo.png'

  test('is configured in the test environment', () => {
    expect(isImgproxyConfigured()).toBe(true)
  })

  test('square fit + webp stays byte-compatible with the legacy signer', () => {
    expect(buildImgproxyUrl(key, parseImgproxyOptions('rs:fit:640:640')!)).toBe(
      signed(`/rs:fit:640:640/f:webp/${source(key)}`),
    )
  })

  test('accepts transform builder modifiers', () => {
    const options = imgproxyTransform().resize({
      type: 'fit',
      width: 640,
      height: 640,
    }).modifiers
    expect(buildImgproxyUrl(key, options)).toBe(
      signed(`/rs:fit:640:640/f:webp/${source(key)}`),
    )
  })

  test('forwards raw segments as-is and defaults the format to webp', () => {
    expect(buildImgproxyUrl(key, parseImgproxyOptions('w:800')!)).toBe(
      signed(`/w:800/f:webp/${source(key)}`),
    )
  })

  test('keeps an explicit format instead of the webp default', () => {
    expect(
      buildImgproxyUrl(
        key,
        parseImgproxyOptions('rs:fill:1200:0/f:avif/q:70')!,
      ),
    ).toBe(signed(`/rs:fill:1200:0/f:avif/q:70/${source(key)}`))
  })

  test('defaults to webp with no options at all', () => {
    expect(buildImgproxyUrl(key)).toBe(signed(`/f:webp/${source(key)}`))
  })
})
