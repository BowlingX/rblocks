import { afterEach, expect, it, vi } from 'vitest'

import { cloudflareClient } from './cloudflare.js'

afterEach(() => {
  vi.doUnmock('cloudflare')
  vi.resetModules()
})

it('creates a client for the token that leaves retries to the purge queue', async () => {
  const client = await cloudflareClient('purge-token')
  expect(client).toMatchObject({ apiToken: 'purge-token', maxRetries: 0 })
})

it('names the missing package when the site lacks the Cloudflare SDK', async () => {
  vi.doMock('cloudflare', () => {
    throw new Error("Cannot find package 'cloudflare'")
  })
  await expect(cloudflareClient('purge-token')).rejects.toThrow(
    'BLOCKS_CDN=cloudflare needs the cloudflare package',
  )
})
