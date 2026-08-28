import { Readable } from 'node:stream'
import { beforeEach, describe, expect, test, vi } from 'vitest'

const lookup = vi.hoisted(() => vi.fn())
const httpsRequest = vi.hoisted(() => vi.fn())

vi.mock('node:dns/promises', () => ({ lookup }))
vi.mock('node:https', () => ({ request: httpsRequest }))

const { fetchClientMetadataResource } = await import('#lib/cimd-fetch.js')

const PUBLIC_ADDRESS = { address: '93.184.216.34', family: 4 }
const CLIENT_ID = 'https://client.example/oauth/metadata'

interface CapturedOptions {
  headers: Record<string, string>
  servername?: string
  lookup: (
    hostname: string,
    options: { all?: boolean },
    callback: (error: Error | null, ...rest: unknown[]) => void,
  ) => void
}

function respondWith(status: number, body: string, headers = {}) {
  httpsRequest.mockImplementation((_url, _options, callback) => {
    const response = Readable.from([Buffer.from(body)]) as Readable & {
      statusCode: number
      statusMessage: string
      headers: Record<string, string>
    }
    response.statusCode = status
    response.statusMessage = 'OK'
    response.headers = { 'content-type': 'application/json', ...headers }
    queueMicrotask(() => callback(response))
    return { once: () => {}, end: () => {} }
  })
}

function capturedOptions(): CapturedOptions {
  return httpsRequest.mock.calls[0]![1] as CapturedOptions
}

beforeEach(() => {
  lookup.mockReset()
  httpsRequest.mockReset()
  lookup.mockResolvedValue([PUBLIC_ADDRESS])
})

describe('fetchClientMetadataResource', () => {
  test('refuses a non-https metadata URL', async () => {
    await expect(
      fetchClientMetadataResource('http://client.example/oauth/metadata'),
    ).rejects.toThrow(/https/u)
    expect(lookup).not.toHaveBeenCalled()
  })

  test('refuses a request that would write', async () => {
    await expect(
      fetchClientMetadataResource(CLIENT_ID, { method: 'POST' }),
    ).rejects.toThrow(/read-only/u)
  })

  test('refuses a hostname that resolves inside the network', async () => {
    lookup.mockResolvedValue([{ address: '169.254.169.254', family: 4 }])
    await expect(fetchClientMetadataResource(CLIENT_ID)).rejects.toThrow(
      /public-routable/u,
    )
    expect(httpsRequest).not.toHaveBeenCalled()
  })

  test('refuses when any answer is not public-routable', async () => {
    lookup.mockResolvedValue([
      PUBLIC_ADDRESS,
      { address: '10.0.0.5', family: 4 },
    ])
    await expect(fetchClientMetadataResource(CLIENT_ID)).rejects.toThrow(
      /public-routable/u,
    )
  })

  test('refuses a hostname with no answers', async () => {
    lookup.mockResolvedValue([])
    await expect(fetchClientMetadataResource(CLIENT_ID)).rejects.toThrow(
      /no DNS addresses/u,
    )
  })

  test('resolves the hostname exactly once', async () => {
    respondWith(200, '{}')
    await fetchClientMetadataResource(CLIENT_ID)
    expect(lookup).toHaveBeenCalledTimes(1)
  })

  test('answers the pinned lookup with an array when node asks for all', async () => {
    // A bare address string is what makes upstream fail with ERR_INVALID_IP_ADDRESS.
    respondWith(200, '{}')
    await fetchClientMetadataResource(CLIENT_ID)

    const callback = vi.fn()
    capturedOptions().lookup('client.example', { all: true }, callback)
    expect(callback).toHaveBeenCalledWith(null, [PUBLIC_ADDRESS])

    const single = vi.fn()
    capturedOptions().lookup('client.example', { all: false }, single)
    expect(single).toHaveBeenCalledWith(null, PUBLIC_ADDRESS.address, 4)
  })

  test('keeps the hostname as the Host header and TLS identity', async () => {
    respondWith(200, '{}')
    await fetchClientMetadataResource(CLIENT_ID)
    expect(capturedOptions().headers['host']).toBe('client.example')
    expect(capturedOptions().servername).toBe('client.example')
  })

  test('returns a redirect instead of following it', async () => {
    respondWith(302, '', { location: 'https://elsewhere.example/metadata' })
    const response = await fetchClientMetadataResource(CLIENT_ID)
    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe(
      'https://elsewhere.example/metadata',
    )
    expect(httpsRequest).toHaveBeenCalledTimes(1)
  })

  test('rejects instead of throwing when the origin sends an invalid status line', async () => {
    // A throw inside the response listener would be an uncaught exception and
    // would leave the promise pending, on a host the client_id chose.
    respondWith(200, '{}')
    httpsRequest.mockImplementation((_url, _options, callback) => {
      const response = Readable.from([Buffer.from('{}')]) as Readable & {
        statusCode: number
        statusMessage: string
        headers: Record<string, string>
      }
      response.statusCode = 200
      response.statusMessage = 'O\u0001K'
      response.headers = { 'content-type': 'application/json' }
      queueMicrotask(() => callback(response))
      return { once: () => {}, end: () => {} }
    })
    await expect(fetchClientMetadataResource(CLIENT_ID)).rejects.toThrow(
      /statusText/iu,
    )
  })

  test('resolves a bracketed IPv6 host without the brackets', async () => {
    lookup.mockResolvedValue([{ address: '2606:4700::1111', family: 6 }])
    respondWith(200, '{}')
    await fetchClientMetadataResource(
      'https://[2606:4700::1111]/oauth/metadata',
    )
    expect(lookup).toHaveBeenCalledWith('2606:4700::1111', expect.anything())
    expect(capturedOptions().servername).toBeUndefined()
  })

  test('gives up on the DNS phase when the caller aborts', async () => {
    lookup.mockImplementation(() => new Promise(() => {}))
    await expect(
      fetchClientMetadataResource(CLIENT_ID, {
        signal: AbortSignal.abort(new Error('timed out')),
      }),
    ).rejects.toThrow('timed out')
    expect(httpsRequest).not.toHaveBeenCalled()
  })

  test('passes the document through to the caller', async () => {
    respondWith(200, JSON.stringify({ client_id: CLIENT_ID }))
    const response = await fetchClientMetadataResource(CLIENT_ID)
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ client_id: CLIENT_ID })
  })
})
