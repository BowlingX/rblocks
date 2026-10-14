import { expect, it } from 'vitest'

import { createCachedTokenClient } from './cached-token-client.js'

it('keeps a newer token when a request refuses the one it replaced', async () => {
  let issued = 0
  const client = createCachedTokenClient(() =>
    Promise.resolve({ token: `token-${++issued}`, ttlMs: 300_000 }),
  )
  const stale = await client.getAccessToken()
  client.invalidate(stale)
  const fresh = await client.getAccessToken()

  client.invalidate(stale)

  expect(await client.getAccessToken()).toBe(fresh)
})
