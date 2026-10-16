import dns from 'node:dns'
import { syncBuiltinESMExports } from 'node:module'
import { afterEach, expect, test, vi } from 'vitest'

import { buildOidcConfig } from '#lib/sso/oidc-config.js'

afterEach(() => {
  vi.restoreAllMocks()
  syncBuiltinESMExports()
})

test('refuses a discovery host that resolves to a private address', async () => {
  vi.spyOn(dns.promises, 'lookup').mockResolvedValue([
    { address: '127.0.0.1', family: 4 },
  ] as never)
  syncBuiltinESMExports()

  await expect(
    buildOidcConfig({ issuer: 'https://idp.rblocks-test.dev', clientId: 'x' }),
  ).rejects.toThrow(/non-publicly-routable/u)
})

test('refuses a provider served over plain HTTP', async () => {
  await expect(
    buildOidcConfig({ issuer: 'http://idp.rblocks-test.dev', clientId: 'x' }),
  ).rejects.toThrow(/not trusted/u)
})
