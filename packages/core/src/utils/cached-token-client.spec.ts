import { expect, it, vi } from 'vitest'

import {
  createCachedTokenClient,
  type TokenCache,
} from './cached-token-client.js'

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

it('reuses the token another client with the same cache issued', async () => {
  const issue = vi.fn(() =>
    Promise.resolve({ token: 'shared', ttlMs: 300_000 }),
  )
  const cache: TokenCache = { issued: null }
  await createCachedTokenClient(issue, Date.now, cache).getAccessToken()

  const other = createCachedTokenClient(issue, Date.now, cache)

  expect(other.peekToken()).toBe('shared')
  expect(await other.getAccessToken()).toBe('shared')
  expect(issue).toHaveBeenCalledOnce()
})
