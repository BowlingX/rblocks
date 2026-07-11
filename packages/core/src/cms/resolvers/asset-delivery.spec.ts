import { describe, expect, it, vi } from 'vitest'

import type { AssetDeliveryRaw, AssetFieldValue } from '#fields'

import { ASSET_RESOLVER_NAME } from '#fields'

import { createAssetDeliveryFetcher } from './asset-delivery.js'
import { createBuiltinResolvers } from './index.js'

interface CapturedRequest {
  url: string
  authorization: string | null
  body: { query: string; variables: Record<string, unknown> }
}

function mockFetch(rows: unknown[], status = 200) {
  const requests: CapturedRequest[] = []
  const fetchFn = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers)
      requests.push({
        url: String(input),
        authorization: headers.get('authorization'),
        body: JSON.parse(String(init?.body)) as CapturedRequest['body'],
      })
      return new Response(JSON.stringify({ data: { assetDelivery: rows } }), {
        status,
      })
    },
  )
  return { fetchFn, requests }
}

const tokenClient = { getAccessToken: vi.fn(async () => 'service-token') }

function row(id: string) {
  return {
    id,
    kind: 'image',
    mimeType: 'image/png',
    width: 100,
    height: 50,
    thumbhash: 'h',
    src: `signed/${id}`,
    sources: [{ width: 800, url: `signed/${id}/800` }],
    downloadUrl: `dl/${id}`,
    altText: 'alt',
    customMetadata: { copyright: 'ACME' },
  }
}

describe('createAssetDeliveryFetcher', () => {
  it('posts the typed AssetDelivery query with a bearer token and maps rows by id', async () => {
    const { fetchFn, requests } = mockFetch([row('a')])
    const fetchDelivery = createAssetDeliveryFetcher({
      tokenClient,
      endpoint: 'https://api.test/api/graphql',
      fetchFn,
    })

    const rows = await fetchDelivery(['a', 'gone'], {
      image: { widths: [400], transform: 'q:80' },
    })

    expect(requests[0]!.url).toBe('https://api.test/api/graphql')
    expect(requests[0]!.authorization).toBe('Bearer service-token')
    expect(requests[0]!.body.query).toContain('query AssetDelivery')
    expect(requests[0]!.body.variables).toEqual({
      ids: ['a', 'gone'],
      image: { widths: [400], transform: 'q:80' },
    })

    expect(rows.get('a')?.src).toBe('signed/a')
    expect(rows.get('a')?.customMetadata).toEqual({ copyright: 'ACME' })
    expect(rows.has('gone')).toBe(false)
  })

  it('short-circuits on empty ids without fetching', async () => {
    const { fetchFn } = mockFetch([])
    const fetchDelivery = createAssetDeliveryFetcher({ tokenClient, fetchFn })

    expect(await fetchDelivery([])).toEqual(new Map())
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('rejects on GraphQL errors and non-200 responses', async () => {
    const failing = vi.fn(
      async () =>
        new Response(JSON.stringify({ errors: [{ message: 'nope' }] }), {
          status: 200,
        }),
    )
    await expect(
      createAssetDeliveryFetcher({ tokenClient, fetchFn: failing })(['a']),
    ).rejects.toThrow(/nope/u)

    const { fetchFn } = mockFetch([], 500)
    await expect(
      createAssetDeliveryFetcher({ tokenClient, fetchFn })(['a']),
    ).rejects.toThrow(/500/u)
  })
})

describe('createBuiltinResolvers', () => {
  it('registers the asset resolver and resolves end to end', async () => {
    const { fetchFn } = mockFetch([row('a')])
    const registry = createBuiltinResolvers({ tokenClient, fetchFn })

    expect(Object.keys(registry)).toEqual([ASSET_RESOLVER_NAME])

    const marker: AssetFieldValue = { $asset: true, id: 'a', kind: 'image' }
    const out = await registry[ASSET_RESOLVER_NAME]!(
      [{ value: marker, config: { image: { widths: [400] } } }],
      { signal: new AbortController().signal },
    )

    expect((out[0] as AssetDeliveryRaw).src).toBe('signed/a')
  })
})
