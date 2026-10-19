import { describe, expect, it } from 'vitest'

import {
  mintPreviewNonce,
  previewNonceAudience,
  verifyPreviewNonce,
} from './nonce.js'

const SECRET = 'a-secret-that-is-long-enough'
const AUDIENCE = previewNonceAudience('https://app.example.com')

const verify = (candidate: string, secret = SECRET, audience = AUDIENCE) =>
  verifyPreviewNonce(secret, audience, candidate, 2_000)

describe('preview nonce', () => {
  it('verifies what it minted until it expires', () => {
    const nonce = mintPreviewNonce(SECRET, AUDIENCE, 1_000)
    expect(verifyPreviewNonce(SECRET, AUDIENCE, nonce, 2_000)).toBe(true)
    expect(verifyPreviewNonce(SECRET, AUDIENCE, nonce, 1_000 + 61_000)).toBe(
      false,
    )
  })

  it('rejects tampering, other secrets, other audiences and garbage', () => {
    const nonce = mintPreviewNonce(SECRET, AUDIENCE, 1_000)
    const [payload, signature] = nonce.split('.')
    expect(verify(nonce, 'other-secret-long-enough')).toBe(false)
    expect(verify(nonce, SECRET, previewNonceAudience('https://other'))).toBe(
      false,
    )
    expect(verify(`${payload}x.${signature}`)).toBe(false)
    expect(verify(`${payload}.${signature}x`)).toBe(false)
    expect(verify(`${nonce}.again`)).toBe(false)
    expect(verify('nope')).toBe(false)
    expect(verify('')).toBe(false)
  })
})
