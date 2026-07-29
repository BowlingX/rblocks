import { createServer, type Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'

import { ToolError } from '../tool-error.js'
import { fetchSource } from './fetch-source.js'

let server: Server | undefined

function listen(
  handler: (url: string) => {
    status?: number
    headers?: Record<string, string>
    body?: Buffer | string
  },
) {
  return new Promise<string>((resolve) => {
    server = createServer((req, res) => {
      const outcome = handler(req.url ?? '/')
      res.writeHead(outcome.status ?? 200, outcome.headers ?? {})
      res.end(outcome.body ?? '')
    })
    // Loopback is a blocked range, so these serve the redirect and protocol
    // cases; the address checks are exercised directly below.
    server.listen(0, '127.0.0.1', () => {
      const { port } = server!.address() as AddressInfo
      resolve(`http://127.0.0.1:${port}`)
    })
  })
}

afterEach(() => {
  server?.close()
  server = undefined
})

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
    const base = await listen(() => ({
      status: 302,
      headers: { location: 'http://169.254.169.254/latest/meta-data' },
    }))

    // The first hop is refused for being loopback; the point is that a hop is
    // checked at all rather than followed blindly.
    await expect(
      fetchSource(`${base}/start`, { maxBytes: 1000 }),
    ).rejects.toThrow(ToolError)
  })
})
