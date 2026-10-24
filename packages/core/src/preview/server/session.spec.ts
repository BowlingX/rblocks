import { describe, expect, test } from 'vitest'

import { MAX_PREVIEW_PINS, type PreviewSession } from '#preview'

import { createPreviewSessionCodec } from './session.js'

const session = (): PreviewSession => ({
  subject: 'private-editor',
  expiresAt: Math.floor(Date.now() / 1000) + 900,
  context: { at: '2030-01-01T12:00:00Z', variants: [] },
  preferences: { locale: 'de', theme: 'dark', colorScheme: 'mauve' },
})

describe('preview session cookie', () => {
  test('encrypts the identity and authenticates the app, key and settings', () => {
    const codec = createPreviewSessionCodec('a'.repeat(32), 'site:app')
    const data = session()
    const cookie = codec.seal(data)
    expect(cookie).not.toContain(data.subject)
    expect(codec.open(cookie)).toEqual(data)
    expect(codec.seal(data)).not.toBe(cookie)
    const tampered = Buffer.from(cookie, 'base64url')
    tampered.writeUInt8(tampered.readUInt8(10) ^ 1, 10)
    expect(codec.open(tampered.toString('base64url'))).toBeNull()
    expect(
      createPreviewSessionCodec('a'.repeat(32), 'other').open(cookie),
    ).toBeNull()
    expect(
      createPreviewSessionCodec('b'.repeat(32), 'site:app').open(cookie),
    ).toBeNull()
  })

  test('uses the real expiry despite a simulated date', () => {
    const codec = createPreviewSessionCodec('a'.repeat(32), 'site:app')
    const data = session()
    data.expiresAt = Math.floor(Date.now() / 1000) - 1
    expect(codec.open(codec.seal(data))).toBeNull()
    expect(codec.open('invalid')).toBeNull()
    expect(() =>
      codec.seal({ ...session(), subject: 'a'.repeat(4000) }),
    ).toThrow('cookie size')
  })

  test('fits the most pins a session can hold', () => {
    const codec = createPreviewSessionCodec('a'.repeat(32), 'site:app')
    const variants = Array.from({ length: MAX_PREVIEW_PINS }, () =>
      crypto.randomUUID(),
    )
    expect(() =>
      codec.seal({
        ...session(),
        context: { at: '2030-01-01T12:00:00.000+01:00', variants },
      }),
    ).not.toThrow()
  })
})
