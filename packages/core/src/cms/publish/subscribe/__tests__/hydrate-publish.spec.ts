import { describe, expect, test, vi } from 'vitest'

import { hydratePublish } from '../hydrate-publish.js'
import {
  addOp,
  deleteOp,
  hydratePublishPayload,
  moveOp,
  nullPublishPayload,
  publishContentOp,
  renameSlugOp,
  unpublishOp,
} from './mock-payloads.js'

function jsonResponseFetch(payload: unknown) {
  return vi.fn(async () => {
    return Response.json(payload, {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  })
}

const PAGE_VARIANT = '00000000-0000-7000-8000-00000000aaaa'
const PAGE_DOC = '00000000-0000-7000-8000-0000000000aa'
const CHRISTMAS_VARIANT = '00000000-0000-7000-8000-00000000bbbb'
const CHRISTMAS_DOC = '00000000-0000-7000-8000-0000000000bb'
const HEADER_VARIANT = '00000000-0000-7000-8000-00000000cccc'
const HEADER_DOC = '00000000-0000-7000-8000-0000000000cc'

describe('hydratePublish', () => {
  test('returns null when the publish row is not found', async () => {
    const fetchFn = jsonResponseFetch(nullPublishPayload())
    const result = await hydratePublish(
      '00000000-0000-0000-0000-000000000000',
      {
        endpoint: 'http://x/api/graphql',
        accessToken: 't',
        fetchFn: fetchFn as unknown as typeof fetch,
      },
    )
    expect(result).toBeNull()
  })

  test('page publish_content yields slugs + variantIds, no symbolIds', async () => {
    const fetchFn = jsonResponseFetch(
      hydratePublishPayload('pub-1', [
        addOp({
          documentSource: {
            __typename: 'PageNode',
            slugPath: 'products/about-us',
          },
        }),
        deleteOp(),
        publishContentOp({
          variantId: CHRISTMAS_VARIANT,
          documentId: CHRISTMAS_DOC,
          slugPaths: ['home', 'campaigns/christmas'],
        }),
      ]),
    )

    const result = await hydratePublish('pub-1', {
      endpoint: 'http://x/api/graphql',
      accessToken: 't',
      fetchFn: fetchFn as unknown as typeof fetch,
    })

    expect(result).toEqual({
      publishId: 'pub-1',
      // `slugPath` is wrapped server-side (SlugPathUrlPlugin) to return URL
      // form, so the hydration helper just propagates whatever the server sent.
      affectedSlugs: expect.arrayContaining([
        'products/about-us',
        'home',
        'campaigns/christmas',
      ]),
      affectedVariantIds: [CHRISTMAS_VARIANT],
      affectedSymbolIds: [],
    })
    expect(result!.affectedSlugs).toHaveLength(3)
  })

  test('symbol unpublish yields the symbol documentId so embedding pages revalidate', async () => {
    const fetchFn = jsonResponseFetch(
      hydratePublishPayload('pub-sym-unpub', [
        unpublishOp({
          variantId: HEADER_VARIANT,
          documentId: HEADER_DOC,
          tree: 'symbol',
        }),
      ]),
    )

    const result = await hydratePublish('pub-sym-unpub', {
      endpoint: 'http://x/api/graphql',
      accessToken: 't',
      fetchFn: fetchFn as unknown as typeof fetch,
    })

    expect(result).toEqual({
      publishId: 'pub-sym-unpub',
      affectedSlugs: [],
      affectedVariantIds: [HEADER_VARIANT],
      affectedSymbolIds: [HEADER_DOC],
    })
  })

  test('page unpublish yields the page slugs, no symbol ids', async () => {
    const fetchFn = jsonResponseFetch(
      hydratePublishPayload('pub-page-unpub', [
        unpublishOp({
          variantId: PAGE_VARIANT,
          documentId: PAGE_DOC,
          tree: 'document',
          slugPaths: ['products/widgets'],
        }),
      ]),
    )

    const result = await hydratePublish('pub-page-unpub', {
      endpoint: 'http://x/api/graphql',
      accessToken: 't',
      fetchFn: fetchFn as unknown as typeof fetch,
    })

    expect(result).toEqual({
      publishId: 'pub-page-unpub',
      affectedSlugs: ['products/widgets'],
      affectedVariantIds: [PAGE_VARIANT],
      affectedSymbolIds: [],
    })
  })

  test('symbol publish_content yields the symbol documentId, no page slugs', async () => {
    const fetchFn = jsonResponseFetch(
      hydratePublishPayload('pub-sym', [
        publishContentOp({
          variantId: HEADER_VARIANT,
          documentId: HEADER_DOC,
          tree: 'symbol',
        }),
      ]),
    )

    const result = await hydratePublish('pub-sym', {
      endpoint: 'http://x/api/graphql',
      accessToken: 't',
      fetchFn: fetchFn as unknown as typeof fetch,
    })

    expect(result).toEqual({
      publishId: 'pub-sym',
      affectedSlugs: [],
      affectedVariantIds: [HEADER_VARIANT],
      affectedSymbolIds: [HEADER_DOC],
    })
  })

  test('dedupes repeated slugs and variant ids', async () => {
    const fetchFn = jsonResponseFetch(
      hydratePublishPayload('pub-2', [
        addOp({
          documentSource: { __typename: 'PageNode', slugPath: 'home' },
        }),
        moveOp({
          documentSource: { __typename: 'PageNode', slugPath: 'home' },
        }),
        publishContentOp({
          variantId: PAGE_VARIANT,
          documentId: PAGE_DOC,
          slugPaths: ['home'],
        }),
        publishContentOp({
          variantId: PAGE_VARIANT,
          documentId: PAGE_DOC,
          slugPaths: ['home'],
        }),
      ]),
    )

    const result = await hydratePublish('pub-2', {
      endpoint: 'http://x/api/graphql',
      accessToken: 't',
      fetchFn: fetchFn as unknown as typeof fetch,
    })

    expect(result!.affectedSlugs).toEqual(['home'])
    expect(result!.affectedVariantIds).toEqual([PAGE_VARIANT])
    expect(result!.affectedSymbolIds).toEqual([])
  })

  test('sends the access token as a Bearer header', async () => {
    const fetchFn = vi.fn(async (_url: string | URL, init?: RequestInit) => {
      const headers = (init?.headers ?? {}) as Record<string, string>
      expect(headers['authorization']).toBe('Bearer my-token')
      return new Response(JSON.stringify(nullPublishPayload()))
    })

    await hydratePublish('pub-3', {
      endpoint: 'http://x/api/graphql',
      accessToken: 'my-token',
      fetchFn: fetchFn as unknown as typeof fetch,
    })

    expect(fetchFn).toHaveBeenCalledOnce()
  })

  test('delete op contributes the deletedNode slugPath', async () => {
    const fetchFn = jsonResponseFetch(
      hydratePublishPayload('pub-del', [
        deleteOp({
          deletedNode: { slugPath: 'campaigns/spring-2025' },
        }),
      ]),
    )

    const result = await hydratePublish('pub-del', {
      endpoint: 'http://x/api/graphql',
      accessToken: 't',
      fetchFn: fetchFn as unknown as typeof fetch,
    })

    expect(result).toEqual({
      publishId: 'pub-del',
      affectedSlugs: ['campaigns/spring-2025'],
      affectedVariantIds: [],
      affectedSymbolIds: [],
    })
  })

  test('delete op with a null deletedNode contributes nothing', async () => {
    const fetchFn = jsonResponseFetch(
      hydratePublishPayload('pub-del-empty', [deleteOp()]),
    )

    const result = await hydratePublish('pub-del-empty', {
      endpoint: 'http://x/api/graphql',
      accessToken: 't',
      fetchFn: fetchFn as unknown as typeof fetch,
    })

    expect(result).toEqual({
      publishId: 'pub-del-empty',
      affectedSlugs: [],
      affectedVariantIds: [],
      affectedSymbolIds: [],
    })
  })

  test('move op contributes both the previous and the new slug paths', async () => {
    const fetchFn = jsonResponseFetch(
      hydratePublishPayload('pub-move', [
        moveOp({
          documentSource: {
            __typename: 'PageNode',
            slugPath: 'docs/api/widgets',
          },
          previousSlugPath: 'guides/widgets',
        }),
      ]),
    )

    const result = await hydratePublish('pub-move', {
      endpoint: 'http://x/api/graphql',
      accessToken: 't',
      fetchFn: fetchFn as unknown as typeof fetch,
    })

    expect(result!.affectedSlugs).toEqual(
      expect.arrayContaining(['docs/api/widgets', 'guides/widgets']),
    )
    expect(result!.affectedSlugs).toHaveLength(2)
  })

  test('rename slug op contributes both the previous and the new slug paths', async () => {
    const fetchFn = jsonResponseFetch(
      hydratePublishPayload('pub-rename', [
        renameSlugOp({
          documentSource: { __typename: 'PageNode', slugPath: 'pricing-2026' },
          previousSlugPath: 'pricing',
        }),
      ]),
    )

    const result = await hydratePublish('pub-rename', {
      endpoint: 'http://x/api/graphql',
      accessToken: 't',
      fetchFn: fetchFn as unknown as typeof fetch,
    })

    expect(result!.affectedSlugs).toEqual(
      expect.arrayContaining(['pricing', 'pricing-2026']),
    )
  })

  test('throws on non-OK HTTP response', async () => {
    const fetchFn = vi.fn(
      async () => new Response('forbidden', { status: 403 }),
    )
    await expect(
      hydratePublish('pub-4', {
        endpoint: 'http://x/api/graphql',
        accessToken: 't',
        fetchFn: fetchFn as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/403/u)
  })
})
