import { describe, expect, it } from 'vitest'

import { createMcpAppVerifyHandler } from './app-verify.js'
import { MCP_APP_VERIFY_PATH } from './tools/render/app-options.js'
import { mintPreviewNonce, previewNonceAudience } from './tools/render/nonce.js'

const SECRET = 'a-secret-that-is-long-enough'
const ORIGIN = 'https://app.example.com'
const APP = { secret: SECRET, url: `${ORIGIN}/rblocks/mcp-app` }

const verifyUrl = (nonce: string, path = MCP_APP_VERIFY_PATH) =>
  `${ORIGIN}${path}?n=${encodeURIComponent(nonce)}`

function verify(nonce: string, now = () => 2_000) {
  return createMcpAppVerifyHandler(APP, now)(new Request(verifyUrl(nonce)))
    .status
}

describe('createMcpAppVerifyHandler', () => {
  it('accepts a nonce once', () => {
    const nonce = mintPreviewNonce(SECRET, previewNonceAudience(ORIGIN), 1_000)
    const handler = createMcpAppVerifyHandler(APP, () => 2_000)
    const request = new Request(verifyUrl(nonce))
    expect(handler(request).status).toBe(204)
    expect(handler(request).status).toBe(403)
  })

  it('refuses forged and expired nonces', () => {
    const nonce = mintPreviewNonce(SECRET, previewNonceAudience(ORIGIN), 1_000)
    expect(verify('forged')).toBe(403)
    expect(verify(nonce, () => 1_000 + 61_000)).toBe(403)
  })

  it('binds the nonce audience to the configured verify path', () => {
    const custom = '/api/site/mcp-app/verify'
    const handler = createMcpAppVerifyHandler(
      { ...APP, verifyPath: custom },
      () => 2_000,
    )
    const forDefault = mintPreviewNonce(
      SECRET,
      previewNonceAudience(ORIGIN),
      1_000,
    )
    const forCustom = mintPreviewNonce(
      SECRET,
      previewNonceAudience(ORIGIN, custom),
      1_000,
    )
    expect(handler(new Request(verifyUrl(forDefault, custom))).status).toBe(403)
    expect(handler(new Request(verifyUrl(forCustom, custom))).status).toBe(204)
  })
})
