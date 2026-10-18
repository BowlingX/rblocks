import { describe, expect, test } from 'vitest'

import { PreviewAccessError, type PreviewSession } from '../index.js'
import { createPreviewSessionCodec } from './session.js'

const session = (): PreviewSession => ({
  accessToken: 'private-bearer',
  identity: {
    kind: 'editor',
    subject: 'user',
    site: 'https://site.test',
    expiresAt: Math.floor(Date.now() / 1000) + 900,
  },
  context: { at: '2030-01-01T12:00:00Z', variants: [] },
})

describe('preview session cookie', () => {
  test('encrypts credentials and authenticates the app, key and settings', () => {
    const codec = createPreviewSessionCodec('a'.repeat(32), 'site:app')
    const data = session()
    const cookie = codec.seal(data)
    expect(cookie).not.toContain(data.accessToken)
    expect(codec.open(cookie)).toEqual(data)
    expect(codec.seal(data)).not.toBe(cookie)
    expect(() =>
      codec.open(`${cookie.slice(0, 10)}x${cookie.slice(11)}`),
    ).toThrow(PreviewAccessError)
    expect(() =>
      createPreviewSessionCodec('a'.repeat(32), 'other').open(cookie),
    ).toThrow(PreviewAccessError)
    expect(() =>
      createPreviewSessionCodec('b'.repeat(32), 'site:app').open(cookie),
    ).toThrow(PreviewAccessError)
  })

  test('uses the real expiry despite a simulated date', () => {
    const codec = createPreviewSessionCodec('a'.repeat(32), 'site:app')
    const data = session()
    data.identity.expiresAt = Math.floor(Date.now() / 1000) - 1
    expect(() => codec.open(codec.seal(data))).toThrow(PreviewAccessError)
    expect(() => codec.open('invalid')).toThrow(PreviewAccessError)
    expect(() =>
      codec.seal({ ...session(), accessToken: 'a'.repeat(4000) }),
    ).toThrow('cookie size')
  })
})
