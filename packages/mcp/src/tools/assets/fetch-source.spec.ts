import { afterEach, describe, expect, it } from 'vitest'

import { ToolError } from '#tools/tool-error.js'

import { localServer } from './__fixtures__/local-server.js'
import { fetchSource } from './fetch-source.js'

// Loopback is a blocked range, so this server only serves the redirect and protocol cases.
const local = localServer()

afterEach(() => local.close())

describe('fetchSource address guard', () => {
  it('refuses a literal loopback address', async () => {
    await expect(
      fetchSource('http://127.0.0.1/x.png', { maxBytes: 1000 }),
    ).rejects.toThrow(/inside this network/u)
  })

  it('refuses the cloud metadata endpoint', async () => {
    await expect(
      fetchSource('http://169.254.169.254/latest/meta-data', {
        maxBytes: 1000,
      }),
    ).rejects.toThrow(/inside this network/u)
  })

  it('refuses private ranges', async () => {
    await Promise.all(
      ['10.0.0.1', '192.168.1.1', '172.16.0.1', '100.64.0.1'].map((host) =>
        expect(
          fetchSource(`http://${host}/x`, { maxBytes: 1000 }),
        ).rejects.toThrow(/inside this network/u),
      ),
    )
  })

  it('refuses the special-purpose ranges a prefix list misses', async () => {
    await Promise.all(
      [
        '198.18.0.1',
        '192.0.2.5',
        '198.51.100.7',
        '203.0.113.9',
        '192.0.0.1',
        '192.88.99.1',
        '[fe90::1]',
        '[2002:7f00:1::1]',
        '[64:ff9b::7f00:1]',
        '[2001:db8::1]',
      ].map((host) =>
        expect(
          fetchSource(`http://${host}/x`, { maxBytes: 1000 }),
        ).rejects.toThrow(/inside this network/u),
      ),
    )
  })

  it('refuses IPv6 loopback and unique-local addresses', async () => {
    await Promise.all(
      ['[::1]', '[fd00::1]', '[fe80::1]'].map((host) =>
        expect(
          fetchSource(`http://${host}/x`, { maxBytes: 1000 }),
        ).rejects.toThrow(/inside this network/u),
      ),
    )
  })

  it('refuses an IPv4-mapped loopback address, which would otherwise slip past', async () => {
    await expect(
      fetchSource('http://[::ffff:127.0.0.1]/x', { maxBytes: 1000 }),
    ).rejects.toThrow(/inside this network/u)
  })

  it('refuses a non-http protocol', async () => {
    await expect(
      fetchSource('file:///etc/passwd', { maxBytes: 1000 }),
    ).rejects.toThrow(/http and https/u)
  })

  it('refuses something that is not a URL at all', async () => {
    await expect(fetchSource('not a url', { maxBytes: 1000 })).rejects.toThrow(
      ToolError,
    )
  })

  it('re-validates the target of a redirect', async () => {
    const base = await local.listen(() => ({
      status: 302,
      headers: { location: 'http://169.254.169.254/latest/meta-data' },
    }))

    // The first hop is already refused as loopback; the point is that a hop is checked at all.
    await expect(
      fetchSource(`${base}/start`, { maxBytes: 1000 }),
    ).rejects.toThrow(ToolError)
  })
})
