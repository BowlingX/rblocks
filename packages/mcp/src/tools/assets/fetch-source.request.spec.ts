import { afterEach, describe, expect, it, vi } from 'vitest'

import { localServer } from './__fixtures__/local-server.js'
import { fetchSource } from './fetch-source.js'

// The address guard blocks loopback, so the guarded lookup is dropped to reach a local server.
vi.mock('node:http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:http')>()
  return {
    ...actual,
    request: (url: URL, options: object, callback: () => void) =>
      actual.request(url, { ...options, lookup: undefined }, callback),
  }
})

const local = localServer('localhost')

afterEach(() => local.close())

describe('fetchSource request', () => {
  it('identifies itself with a User-Agent', async () => {
    let userAgent: string | undefined
    const base = await local.listen((req) => {
      userAgent = req.headers['user-agent']
      return { headers: { 'content-type': 'image/png' }, body: 'x' }
    })
    await fetchSource(`${base}/a.png`, { maxBytes: 1000 })
    expect(userAgent).toMatch(/^rblocks-mcp\/\d/u)
  })

  it('points a refused fetch at the presigned mode', async () => {
    const base = await local.listen(() => ({ status: 403 }))
    await expect(
      fetchSource(`${base}/a.png`, { maxBytes: 1000 }),
    ).rejects.toThrow(
      /HTTP 403\. The host refused this server.*presigned mode/u,
    )
  })
})
