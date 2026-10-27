import { describe, expect, it } from 'vitest'

import { createMcpAppVerifyHandler } from './app-verify.js'
import { createMemoryOnceStore } from './stores/once-store.js'
import { MCP_APP_VERIFY_PATH } from './tools/render/app-options.js'
import { mintPreviewNonce, previewNonceAudience } from './tools/render/nonce.js'

const SECRET = 'a-secret-that-is-long-enough'
const ORIGIN = 'https://app.example.com'
const APP = { secret: SECRET, url: `${ORIGIN}/rblocks/mcp-app` }

const verifyUrl = (nonce: string, path = MCP_APP_VERIFY_PATH) =>
  `${ORIGIN}${path}?n=${encodeURIComponent(nonce)}`

async function verify(nonce: string, now = () => 2_000) {
  const handler = createMcpAppVerifyHandler(APP, { now })
  return (await handler(new Request(verifyUrl(nonce)))).status
}

describe('createMcpAppVerifyHandler', () => {
  it('accepts a nonce once', async () => {
    const nonce = mintPreviewNonce(SECRET, previewNonceAudience(ORIGIN), 1_000)
    const handler = createMcpAppVerifyHandler(APP, { now: () => 2_000 })
    const request = new Request(verifyUrl(nonce))
    expect((await handler(request)).status).toBe(204)
    expect((await handler(request)).status).toBe(403)
  })

  it('accepts a nonce once across handlers sharing a store', async () => {
    const nonce = mintPreviewNonce(SECRET, previewNonceAudience(ORIGIN), 1_000)
    const now = () => 2_000
    const once = createMemoryOnceStore(now)
    const request = new Request(verifyUrl(nonce))
    const first = createMcpAppVerifyHandler(APP, { now, once })
    const second = createMcpAppVerifyHandler(APP, { now, once })
    expect((await first(request)).status).toBe(204)
    expect((await second(request)).status).toBe(403)
  })

  it('refuses forged and expired nonces', async () => {
    const nonce = mintPreviewNonce(SECRET, previewNonceAudience(ORIGIN), 1_000)
    expect(await verify('forged')).toBe(403)
    expect(await verify(nonce, () => 1_000 + 61_000)).toBe(403)
  })

  it('binds the nonce audience to the configured verify path', async () => {
    const custom = '/api/site/mcp-app/verify'
    const handler = createMcpAppVerifyHandler(
      { ...APP, verifyPath: custom },
      { now: () => 2_000 },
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
    const status = async (nonce: string) =>
      (await handler(new Request(verifyUrl(nonce, custom)))).status
    expect(await status(forDefault)).toBe(403)
    expect(await status(forCustom)).toBe(204)
  })
})
