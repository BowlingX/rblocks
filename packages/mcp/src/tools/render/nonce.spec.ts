import { describe, expect, it } from 'vitest'

import { mintPreviewNonce, verifyPreviewNonce } from './nonce.js'

const SECRET = 'a-secret-that-is-long-enough'

describe('preview nonce', () => {
  it('verifies what it minted until it expires', () => {
    const nonce = mintPreviewNonce(SECRET, 1_000)
    expect(verifyPreviewNonce(SECRET, nonce, 2_000)).toBe(true)
    expect(verifyPreviewNonce(SECRET, nonce, 1_000 + 16 * 60_000)).toBe(false)
  })

  it('rejects tampering, other secrets and garbage', () => {
    const nonce = mintPreviewNonce(SECRET, 1_000)
    const [payload, signature] = nonce.split('.')
    expect(verifyPreviewNonce('other-secret-long-enough', nonce, 2_000)).toBe(
      false,
    )
    expect(verifyPreviewNonce(SECRET, `${payload}x.${signature}`, 2_000)).toBe(
      false,
    )
    expect(verifyPreviewNonce(SECRET, `${payload}.${signature}x`, 2_000)).toBe(
      false,
    )
    expect(verifyPreviewNonce(SECRET, 'nope', 2_000)).toBe(false)
    expect(verifyPreviewNonce(SECRET, '', 2_000)).toBe(false)
  })
})
