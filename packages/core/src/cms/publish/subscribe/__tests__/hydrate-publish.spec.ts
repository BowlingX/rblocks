import { describe, expect, test, vi } from 'vitest'

import { hydratePublish } from '../hydrate-publish.js'
import { hydratePublishPayload, nullPublishPayload } from './mock-payloads.js'

const VARIANT = '00000000-0000-7000-8000-00000000aaaa'
const SYMBOL = '00000000-0000-7000-8000-0000000000cc'
const ITEM = '00000000-0000-7000-8000-0000000000dd'

async function hydrate(respond: () => Response, accessToken = 't') {
  const fetchFn = vi.fn(async () => respond())
  const result = await hydratePublish('pub-1', {
    endpoint: 'http://x/api/graphql',
    tokens: { getAccessToken: async () => accessToken, invalidate() {} },
    fetchFn: fetchFn as unknown as typeof fetch,
  })
  return { result, fetchFn }
}

const json = (payload: unknown) => () => Response.json(payload)

describe('hydratePublish', () => {
  test('returns null when the publish row is not found', async () => {
    const { result } = await hydrate(json(nullPublishPayload()))
    expect(result).toBeNull()
  })

  test('maps the affected targets and keeps the empty homepage slug', async () => {
    const { result } = await hydrate(
      json(
        hydratePublishPayload('pub-1', {
          slugPaths: ['', 'docs/widgets', null],
          subtreeSlugPaths: ['docs/widgets'],
          variantIds: [VARIANT],
          symbolIds: [SYMBOL],
          symbolSlugPaths: ['layout/header'],
          collectionNames: ['redirects', 'products'],
          collectionItemIds: [ITEM],
          bulkCollectionNames: ['products'],
          documentsChanged: true,
        }),
      ),
    )
    expect(result).toEqual({
      publishId: 'pub-1',
      affectedSlugs: ['', 'docs/widgets'],
      affectedSubtreeSlugs: ['docs/widgets'],
      affectedVariantIds: [VARIANT],
      affectedSymbolIds: [SYMBOL],
      affectedSymbolSlugs: ['layout/header'],
      affectedCollections: ['redirects', 'products'],
      affectedCollectionItemIds: [ITEM],
      affectedBulkCollections: ['products'],
      documentsChanged: true,
    })
  })

  test('yields empty sets when no operation applied', async () => {
    const { result } = await hydrate(json(hydratePublishPayload('pub-1', null)))
    expect(result).toEqual({
      publishId: 'pub-1',
      affectedSlugs: [],
      affectedSubtreeSlugs: [],
      affectedVariantIds: [],
      affectedSymbolIds: [],
      affectedSymbolSlugs: [],
      affectedCollections: [],
      affectedCollectionItemIds: [],
      affectedBulkCollections: [],
      documentsChanged: false,
    })
  })

  test('sends the access token as a Bearer header', async () => {
    const { fetchFn } = await hydrate(json(nullPublishPayload()), 'my-token')
    expect(fetchFn).toHaveBeenCalledOnce()
    const [, init] = fetchFn.mock.calls[0] as unknown as [unknown, RequestInit]
    expect(new Headers(init?.headers).get('authorization')).toBe(
      'Bearer my-token',
    )
  })

  test('throws on non-OK HTTP response', async () => {
    await expect(
      hydrate(() => new Response('forbidden', { status: 403 })),
    ).rejects.toThrow(/403/u)
  })
})
