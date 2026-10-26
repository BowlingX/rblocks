import { describe, expect, test, vi } from 'vitest'

import { TokenRequestError } from '#utils/token-request.js'

import { createOAuthTokenClient } from '../token-client.js'

interface MockFetchOptions {
  expiresIn?: number
  responses?: string[]
}

function makeMockFetch(options: MockFetchOptions = {}) {
  const calls: { url: string; body: string; authorization: string | null }[] =
    []
  const responses = options.responses
  let i = 0
  const fetchFn = vi.fn(async (url: string | URL, init?: RequestInit) => {
    const token = responses ? responses[i++]! : `tok-${calls.length + 1}`
    const body =
      init?.body instanceof URLSearchParams ? init.body.toString() : ''
    calls.push({
      url: String(url),
      body,
      authorization: new Headers(init?.headers).get('authorization'),
    })
    return new Response(
      JSON.stringify({
        access_token: token,
        token_type: 'Bearer',
        expires_in: options.expiresIn ?? 300,
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    )
  })
  return { fetchFn, calls }
}

describe('createOAuthTokenClient', () => {
  test('first call POSTs the client_credentials grant with client_secret_basic', async () => {
    const { fetchFn, calls } = makeMockFetch()
    const client = createOAuthTokenClient({
      endpoint: 'https://example/oauth2/token',
      clientId: 'c1',
      clientSecret: 's 1:+',
      resource: 'https://api.example',
      fetchFn: fetchFn as unknown as typeof fetch,
    })

    const token = await client.getAccessToken()
    expect(token).toBe('tok-1')
    expect(calls).toHaveLength(1)
    expect(calls[0]!.body).toContain('grant_type=client_credentials')
    expect(calls[0]!.body).not.toContain('client_secret')
    expect(calls[0]!.authorization).toBe(`Basic ${btoa('c1:s+1%3A%2B')}`)
  })

  test('second call within expiry uses cache (no extra POST)', async () => {
    const { fetchFn, calls } = makeMockFetch({ expiresIn: 300 })
    let now = 1_000_000
    const client = createOAuthTokenClient({
      endpoint: 'https://example/oauth2/token',
      clientId: 'c',
      clientSecret: 's',
      resource: 'https://api.example',
      fetchFn: fetchFn as unknown as typeof fetch,
      now: () => now,
    })

    const first = await client.getAccessToken()
    now += 60_000 // 1 minute later, well within the 5-min TTL
    const second = await client.getAccessToken()

    expect(second).toBe(first)
    expect(calls).toHaveLength(1)
  })

  test('after expiry (minus skew) re-POSTs for a fresh token', async () => {
    const { fetchFn, calls } = makeMockFetch({
      expiresIn: 300,
      responses: ['tok-A', 'tok-B'],
    })
    let now = 1_000_000
    const client = createOAuthTokenClient({
      endpoint: 'https://example/oauth2/token',
      clientId: 'c',
      clientSecret: 's',
      resource: 'https://api.example',
      fetchFn: fetchFn as unknown as typeof fetch,
      now: () => now,
    })

    expect(await client.getAccessToken()).toBe('tok-A')
    // Advance past the (expiresAt - 60s skew) threshold.
    now += 300_000 // 5 minutes — outside the 60 s skew window
    expect(await client.getAccessToken()).toBe('tok-B')
    expect(calls).toHaveLength(2)
  })

  test('concurrent callers during a re-fetch share one in-flight request', async () => {
    let resolveResponse: ((value: Response) => void) | null = null
    const fetchFn = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveResponse = resolve
        }),
    )
    const client = createOAuthTokenClient({
      endpoint: 'https://example/oauth2/token',
      clientId: 'c',
      clientSecret: 's',
      resource: 'https://api.example',
      fetchFn: fetchFn as unknown as typeof fetch,
    })

    const a = client.getAccessToken()
    const b = client.getAccessToken()

    expect(fetchFn).toHaveBeenCalledTimes(1)
    resolveResponse!(
      new Response(
        JSON.stringify({
          access_token: 'shared',
          token_type: 'Bearer',
          expires_in: 300,
        }),
      ),
    )

    expect(await a).toBe('shared')
    expect(await b).toBe('shared')
    expect(fetchFn).toHaveBeenCalledTimes(1)
  })

  test('invalidate() forces a refresh on the next call', async () => {
    const { fetchFn, calls } = makeMockFetch({
      responses: ['tok-1', 'tok-2'],
    })
    const client = createOAuthTokenClient({
      endpoint: 'https://example/oauth2/token',
      clientId: 'c',
      clientSecret: 's',
      resource: 'https://api.example',
      fetchFn: fetchFn as unknown as typeof fetch,
    })

    expect(await client.getAccessToken()).toBe('tok-1')
    client.invalidate()
    expect(await client.getAccessToken()).toBe('tok-2')
    expect(calls).toHaveLength(2)
  })

  test('peekToken returns the cached token while still fresh; null otherwise', async () => {
    const { fetchFn } = makeMockFetch({ expiresIn: 300 })
    let now = 1_000_000
    const client = createOAuthTokenClient({
      endpoint: 'https://example/oauth2/token',
      clientId: 'c',
      clientSecret: 's',
      resource: 'https://api.example',
      fetchFn: fetchFn as unknown as typeof fetch,
      now: () => now,
    })

    expect(client.peekToken()).toBeNull()
    await client.getAccessToken()
    expect(client.peekToken()).toBe('tok-1')

    // Advance past the 60s skew window — peek must report null even though
    // the cached value isn't formally evicted until the next async fetch.
    now += 300_000
    expect(client.peekToken()).toBeNull()
  })

  test('non-OK responses throw', async () => {
    const fetchFn = vi.fn(
      () => new Response('nope', { status: 401, statusText: 'Unauthorized' }),
    )
    const client = createOAuthTokenClient({
      endpoint: 'https://example/oauth2/token',
      clientId: 'c',
      clientSecret: 's',
      resource: 'https://api.example',
      fetchFn: fetchFn as unknown as typeof fetch,
    })

    await expect(client.getAccessToken()).rejects.toThrow(/401/u)
  })

  test('a rate-limited endpoint holds off every client of it until the retry time', async () => {
    let now = 1_000_000
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json(
          { message: 'Too many requests. Please try again later.' },
          { status: 429, headers: { 'x-retry-after': '20' } },
        ),
      )
      .mockResolvedValue(
        Response.json({ access_token: 'tok', token_type: 'Bearer' }),
      )
    const clientFor = (scope: string) =>
      createOAuthTokenClient({
        endpoint: 'https://limited.example/oauth2/token',
        clientId: 'c',
        clientSecret: 's',
        resource: 'https://api.example',
        scope,
        fetchFn,
        now: () => now,
      })
    const render = clientFor('content:read_published')
    const sync = clientFor('schema:sync')

    const refused = await render
      .getAccessToken()
      .catch((error: unknown) => error)
    expect(refused).toBeInstanceOf(TokenRequestError)
    expect(refused).toMatchObject({ status: 429, retryAfterMs: 20_000 })
    now += 19_000
    await expect(sync.getAccessToken()).rejects.toMatchObject({
      status: 429,
      retryAfterMs: 1000,
    })
    expect(fetchFn).toHaveBeenCalledTimes(1)

    now += 1000
    expect(await sync.getAccessToken()).toBe('tok')
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })

  test('refusals carry the OAuth error code and ask nobody to wait', async () => {
    const fetchFn = vi.fn(async () =>
      Response.json({ error: 'invalid_scope' }, { status: 400 }),
    )
    const client = createOAuthTokenClient({
      endpoint: 'https://example/oauth2/token',
      clientId: 'c',
      clientSecret: 's',
      resource: 'https://api.example',
      fetchFn,
    })

    await expect(client.getAccessToken()).rejects.toMatchObject({
      status: 400,
      oauthError: 'invalid_scope',
      retryAfterMs: null,
      message: 'OAuth token request failed: 400 invalid_scope',
    })
    await expect(client.getAccessToken()).rejects.toThrow(/invalid_scope/u)
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })
})
