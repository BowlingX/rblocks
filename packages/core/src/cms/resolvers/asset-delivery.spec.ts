import { describe, expect, it, vi } from 'vitest'

import type { AssetDeliveryRaw, AssetFieldValue } from '#fields'

import { ASSET_RESOLVER_NAME } from '#fields'

import { createAssetDeliveryFetcher } from './asset-delivery.js'
import { createBuiltinResolvers } from './index.js'

interface CapturedRequest {
  url: string
  authorization: string | null
  signal: AbortSignal | undefined
  body: { query: string; variables: Record<string, unknown> }
}

function graphqlOk(rows: unknown[], status = 200) {
  return new Response(JSON.stringify({ data: { assetDelivery: rows } }), {
    status,
  })
}

function mockFetch(thunks: Array<() => Response>) {
  const requests: CapturedRequest[] = []
  const fetchFn = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      requests.push({
        url: String(input),
        authorization: new Headers(init?.headers).get('authorization'),
        signal: init?.signal ?? undefined,
        body: JSON.parse(String(init?.body)) as CapturedRequest['body'],
      })
      const next = thunks.shift()
      if (!next) throw new Error('unexpected request')
      return next()
    },
  )
  return { fetchFn, requests }
}

const tokenClient = { getAccessToken: vi.fn(async () => 'service-token') }

function row(id: string, transform: string | null = null) {
  const suffix = transform ? `?t=${transform}` : ''
  return {
    id,
    kind: 'image',
    mimeType: 'image/png',
    width: 100,
    height: 50,
    thumbhash: 'h',
    src: `signed/${id}${suffix}`,
    sources: [{ width: 800, url: `signed/${id}/800` }],
    downloadUrl: `dl/${id}`,
    altText: 'alt',
    customMetadata: { copyright: 'ACME' },
    transform,
  }
}

describe('createAssetDeliveryFetcher', () => {
  it('posts the typed AssetDelivery query with a bearer token and maps rows by id', async () => {
    const { fetchFn, requests } = mockFetch([() => graphqlOk([row('a')])])
    const fetchDelivery = createAssetDeliveryFetcher({
      tokenClient,
      endpoint: 'https://api.test/api/graphql',
      fetchFn,
    })

    const rows = await fetchDelivery([{ id: 'a' }, { id: 'gone' }], {
      image: { widths: [400], transform: 'q:80' },
    })

    expect(requests[0]!.url).toBe('https://api.test/api/graphql')
    expect(requests[0]!.authorization).toBe('Bearer service-token')
    expect(requests[0]!.body.query).toContain('query AssetDelivery')
    expect(requests[0]!.body.variables).toEqual({
      requests: [
        { id: 'a', transform: null },
        { id: 'gone', transform: null },
      ],
      image: { widths: [400], transform: 'q:80' },
    })

    expect(rows.get('a')?.src).toBe('signed/a')
    expect(rows.get('a')?.customMetadata).toEqual({ copyright: 'ACME' })
    expect(rows.has('gone')).toBe(false)
  })

  it('keys rows by variant, so one asset can carry two edits', async () => {
    const { fetchFn, requests } = mockFetch([
      () => graphqlOk([row('a', 'rot:90'), row('a', 'rot:180'), row('a')]),
    ])
    const fetchDelivery = createAssetDeliveryFetcher({ tokenClient, fetchFn })

    const rows = await fetchDelivery([
      { id: 'a', transform: 'rot:90' },
      { id: 'a', transform: 'rot:180' },
      { id: 'a' },
    ])

    expect(requests[0]!.body.variables['requests']).toEqual([
      { id: 'a', transform: 'rot:90' },
      { id: 'a', transform: 'rot:180' },
      { id: 'a', transform: null },
    ])
    expect(rows.size).toBe(3)
    expect(rows.get('a|rot:90')?.src).toBe('signed/a?t=rot:90')
    expect(rows.get('a|rot:180')?.src).toBe('signed/a?t=rot:180')
    expect(rows.get('a')?.src).toBe('signed/a')
  })

  it('short-circuits on empty ids without fetching', async () => {
    const { fetchFn } = mockFetch([])
    const fetchDelivery = createAssetDeliveryFetcher({ tokenClient, fetchFn })

    expect(await fetchDelivery([])).toEqual(new Map())
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('rejects on GraphQL errors without retrying', async () => {
    const { fetchFn, requests } = mockFetch([
      () =>
        new Response(JSON.stringify({ errors: [{ message: 'nope' }] }), {
          status: 200,
        }),
    ])
    await expect(
      createAssetDeliveryFetcher({ tokenClient, fetchFn })([{ id: 'a' }]),
    ).rejects.toThrow(/nope/u)
    expect(requests).toHaveLength(1)
  })

  it('rejects on a malformed success answer without retrying', async () => {
    const { fetchFn, requests } = mockFetch([
      () => new Response(JSON.stringify({}), { status: 200 }),
    ])
    await expect(
      createAssetDeliveryFetcher({ tokenClient, fetchFn })([{ id: 'a' }]),
    ).rejects.toThrow(/missing data/u)
    expect(requests).toHaveLength(1)
  })

  it('rejects on a persistent 5xx after one retry', async () => {
    const { fetchFn, requests } = mockFetch([
      () => graphqlOk([], 500),
      () => graphqlOk([], 500),
    ])
    await expect(
      createAssetDeliveryFetcher({ tokenClient, fetchFn })([{ id: 'a' }]),
    ).rejects.toThrow(/500/u)
    expect(requests).toHaveLength(2)
  })

  it('retries once with a fresh token when the API rejects the bearer', async () => {
    let current = 'stale-token'
    const rotating = {
      getAccessToken: vi.fn(async () => current),
      invalidate: vi.fn(() => {
        current = 'fresh-token'
      }),
    }
    const { fetchFn, requests } = mockFetch([
      () => new Response('', { status: 401 }),
      () => graphqlOk([row('a')]),
    ])

    const rows = await createAssetDeliveryFetcher({
      tokenClient: rotating,
      fetchFn,
    })([{ id: 'a' }])

    expect(requests.map((r) => r.authorization)).toEqual([
      'Bearer stale-token',
      'Bearer fresh-token',
    ])
    expect(rotating.invalidate).toHaveBeenCalledTimes(1)
    expect(rows.get('a')?.src).toBe('signed/a')
  })

  it('retries a transient 5xx once', async () => {
    const { fetchFn, requests } = mockFetch([
      () => new Response('bad gateway', { status: 502 }),
      () => graphqlOk([row('a')]),
    ])

    const rows = await createAssetDeliveryFetcher({ tokenClient, fetchFn })([
      { id: 'a' },
    ])

    expect(requests).toHaveLength(2)
    expect(rows.get('a')?.src).toBe('signed/a')
  })

  it.each([429, 503])(
    'does not repeat a %i that asked to wait',
    async (status) => {
      const { fetchFn, requests } = mockFetch([
        () => new Response('', { status, headers: { 'retry-after': '30' } }),
      ])
      await expect(
        createAssetDeliveryFetcher({ tokenClient, fetchFn })([{ id: 'a' }]),
      ).rejects.toThrow(new RegExp(String(status), 'u'))
      expect(requests).toHaveLength(1)
    },
  )

  it('retries a network failure once', async () => {
    const { fetchFn } = mockFetch([
      () => {
        throw new TypeError('fetch failed')
      },
      () => graphqlOk([row('a')]),
    ])

    const rows = await createAssetDeliveryFetcher({ tokenClient, fetchFn })([
      { id: 'a' },
    ])

    expect(rows.get('a')?.src).toBe('signed/a')
  })

  it('retries when acquiring the token fails', async () => {
    const flaky = {
      getAccessToken: vi
        .fn<() => Promise<string>>()
        .mockRejectedValueOnce(new Error('OAuth token request failed: 503'))
        .mockResolvedValue('service-token'),
    }
    const { fetchFn, requests } = mockFetch([() => graphqlOk([row('a')])])

    const rows = await createAssetDeliveryFetcher({
      tokenClient: flaky,
      fetchFn,
    })([{ id: 'a' }])

    expect(flaky.getAccessToken).toHaveBeenCalledTimes(2)
    expect(requests.map((r) => r.authorization)).toEqual([
      'Bearer service-token',
    ])
    expect(rows.get('a')?.src).toBe('signed/a')
  })
})

describe('createBuiltinResolvers', () => {
  it('registers the asset resolver and resolves end to end', async () => {
    const { fetchFn, requests } = mockFetch([() => graphqlOk([row('a')])])
    const [asset, ...rest] = createBuiltinResolvers({ tokenClient, fetchFn })

    expect(asset?.name).toBe(ASSET_RESOLVER_NAME)
    expect(rest).toEqual([])

    const signal = new AbortController().signal
    const marker: AssetFieldValue = { $asset: true, id: 'a', kind: 'image' }
    const out = await asset!.adapter(
      [{ value: marker, config: { image: { widths: [400] } } }],
      { signal },
    )

    expect((out[0] as AssetDeliveryRaw).src).toBe('signed/a')
    expect(requests[0]!.signal).toBe(signal)
  })
})
