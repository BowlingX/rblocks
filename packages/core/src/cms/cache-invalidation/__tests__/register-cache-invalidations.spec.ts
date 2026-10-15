import { describe, expect, test, vi } from 'vitest'

import {
  collectionCacheTag,
  collectionItemCacheTag,
  collectionItemsCacheTag,
  documentsCacheTag,
  pageCacheTag,
  subtreeCacheTag,
  symbolCacheTag,
  symbolSlugCacheTag,
  variantCacheTag,
} from '#cms/static/cache.js'

import type { HandleContext } from '../register-cache-invalidations.js'

import {
  changedAssetIds,
  createRetryQueue,
  handleAssetsChanged,
  handleCollectionChanged,
  handlePublishApplied,
  handleVariantChanged,
  makePostInvalidator,
  RevalidateError,
} from '../register-cache-invalidations.js'
import { MAX_REVALIDATE_TAGS } from '../revalidate-route.js'

const SLUG = 'products/about'
const VARIANT = '00000000-0000-7000-8000-00000000aaaa'
const SYMBOL = '00000000-0000-7000-8000-0000000000bb'
const ITEM = '00000000-0000-7000-8000-0000000000cc'

function ctx(overrides: Partial<HandleContext>) {
  return {
    graphqlUrl: 'http://x/api/graphql',
    tokenClient: { getAccessToken: vi.fn(async () => 'token') },
    invalidateTags: vi.fn(async () => {}),
    ...overrides,
  }
}

describe('handlePublishApplied', () => {
  test('posts variant, slug and listing tags for an unpublish-shaped hydration', async () => {
    const invalidateTags = vi.fn(async () => {})
    const hydrate = vi.fn(async () => ({
      publishId: 'pub-1',
      affectedSlugs: [SLUG],
      affectedSubtreeSlugs: [],
      affectedVariantIds: [VARIANT],
      affectedSymbolIds: [],
      affectedSymbolSlugs: [],
      affectedCollections: [],
      affectedCollectionItemIds: [],
      affectedBulkCollections: [],
      documentsChanged: true,
    }))
    await handlePublishApplied('pub-1', ctx({ invalidateTags, hydrate }))

    expect(hydrate).toHaveBeenCalledWith('pub-1', {
      endpoint: 'http://x/api/graphql',
      accessToken: 'token',
    })
    expect(invalidateTags).toHaveBeenCalledTimes(1)
    expect(invalidateTags).toHaveBeenCalledWith([
      pageCacheTag(SLUG),
      variantCacheTag(VARIANT),
      documentsCacheTag(),
    ])
  })

  test('includes symbol, symbol slug, collection and collection item tags', async () => {
    const invalidateTags = vi.fn(async () => {})
    const hydrate = vi.fn(async () => ({
      publishId: 'pub-2',
      affectedSlugs: [],
      affectedSubtreeSlugs: [],
      affectedVariantIds: [],
      affectedSymbolIds: [SYMBOL],
      affectedSymbolSlugs: ['layout/header'],
      affectedCollections: ['redirects', 'products'],
      affectedCollectionItemIds: [ITEM],
      affectedBulkCollections: ['products'],
      documentsChanged: false,
    }))
    await handlePublishApplied('pub-2', ctx({ invalidateTags, hydrate }))
    expect(invalidateTags).toHaveBeenCalledWith([
      symbolCacheTag(SYMBOL),
      symbolSlugCacheTag('layout/header'),
      collectionCacheTag('redirects'),
      collectionCacheTag('products'),
      collectionItemCacheTag(ITEM),
      collectionItemsCacheTag('products'),
    ])
  })

  test('drops tags inside an invalidated subtree', async () => {
    const invalidateTags = vi.fn(async () => {})
    const hydrate = vi.fn(async () => ({
      publishId: 'pub-6',
      affectedSlugs: ['a', 'a/x', 'a/x/y', 'b'],
      affectedSubtreeSlugs: ['a', 'a/x', 'a/x/y'],
      affectedVariantIds: [],
      affectedSymbolIds: [],
      affectedSymbolSlugs: [],
      affectedCollections: [],
      affectedCollectionItemIds: [],
      affectedBulkCollections: [],
      documentsChanged: false,
    }))
    await handlePublishApplied('pub-6', ctx({ invalidateTags, hydrate }))
    expect(invalidateTags).toHaveBeenCalledWith([
      pageCacheTag('a'),
      pageCacheTag('b'),
      subtreeCacheTag('a'),
    ])
  })

  test('does not invalidate when hydration returns null', async () => {
    const invalidateTags = vi.fn(async () => {})
    const hydrate = vi.fn(async () => null)
    await handlePublishApplied('pub-3', ctx({ invalidateTags, hydrate }))
    expect(invalidateTags).not.toHaveBeenCalled()
  })

  test('rejects a hydration error so the queue can retry it', async () => {
    const invalidateTags = vi.fn(async () => {})
    const hydrate = vi.fn(async () => {
      throw new Error('boom')
    })
    await expect(
      handlePublishApplied('pub-4', ctx({ invalidateTags, hydrate })),
    ).rejects.toThrow('boom')
    expect(invalidateTags).not.toHaveBeenCalled()
  })
})

describe('handleCollectionChanged', () => {
  test('posts the listings with the changed items, or every item-tagged read when they are unknown', async () => {
    const invalidateTags = vi.fn(async () => {})
    const collection = { rowId: 'c', name: 'notes' }
    await handleCollectionChanged(
      { collection, itemIds: [ITEM] },
      { invalidateTags },
    )
    await handleCollectionChanged(
      { collection, itemIds: null },
      { invalidateTags },
    )
    await handleCollectionChanged(
      { collection: null, itemIds: null },
      { invalidateTags },
    )
    expect(invalidateTags.mock.calls).toEqual([
      [[collectionCacheTag('notes'), collectionItemCacheTag(ITEM)]],
      [[collectionCacheTag('notes'), collectionItemsCacheTag('notes')]],
    ])
  })
})

describe('handleVariantChanged', () => {
  test('posts variant, page and listing tags when a page variant window flips', async () => {
    const invalidateTags = vi.fn(async () => {})
    await handleVariantChanged(
      {
        event: 'window',
        id: VARIANT,
        variant: {
          rowId: VARIANT,
          affectedSlugPaths: [SLUG],
          affectedSymbolId: null,
        },
      },
      { invalidateTags },
    )
    expect(invalidateTags).toHaveBeenCalledWith([
      variantCacheTag(VARIANT),
      pageCacheTag(SLUG),
      documentsCacheTag(),
    ])
  })

  test('posts variant + symbol tags for a symbol-variant settings event', async () => {
    const invalidateTags = vi.fn(async () => {})
    await handleVariantChanged(
      {
        event: 'update',
        id: VARIANT,
        variant: {
          rowId: VARIANT,
          affectedSlugPaths: null,
          affectedSymbolId: SYMBOL,
        },
      },
      { invalidateTags },
    )
    expect(invalidateTags).toHaveBeenCalledWith([
      variantCacheTag(VARIANT),
      symbolCacheTag(SYMBOL),
    ])
  })

  test('falls back to the payload id and the listings when the row is hidden or deleted', async () => {
    const invalidateTags = vi.fn(async () => {})
    await handleVariantChanged(
      { event: 'delete', id: VARIANT, variant: null },
      { invalidateTags },
    )
    expect(invalidateTags).toHaveBeenCalledWith([
      variantCacheTag(VARIANT),
      documentsCacheTag(),
    ])
  })

  test('filters null slug entries and keeps the empty homepage slug', async () => {
    const invalidateTags = vi.fn(async () => {})
    await handleVariantChanged(
      {
        event: 'update',
        id: VARIANT,
        variant: {
          rowId: VARIANT,
          affectedSlugPaths: [null, '', SLUG],
          affectedSymbolId: null,
        },
      },
      { invalidateTags },
    )
    expect(invalidateTags).toHaveBeenCalledWith([
      variantCacheTag(VARIANT),
      pageCacheTag(''),
      pageCacheTag(SLUG),
      documentsCacheTag(),
    ])
  })
})

describe('createRetryQueue', () => {
  test('invalidates the tags of every event in one window once, without duplicates', async () => {
    vi.useFakeTimers()
    const invalidate = vi.fn(async (_tags: string[]) => {})
    const queue = createRetryQueue(invalidate, 'revalidate tags')

    queue.add([variantCacheTag('a'), pageCacheTag('x'), documentsCacheTag()])
    queue.add([variantCacheTag('b'), pageCacheTag('y'), documentsCacheTag()])
    await vi.advanceTimersByTimeAsync(250)

    expect(invalidate).toHaveBeenCalledExactlyOnceWith([
      variantCacheTag('a'),
      pageCacheTag('x'),
      documentsCacheTag(),
      variantCacheTag('b'),
      pageCacheTag('y'),
    ])
    vi.useRealTimers()
  })

  test('retries a failed batch, and gives up on a permanent failure', async () => {
    vi.useFakeTimers()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const flush = vi
      .fn(async (_keys: string[]) => {})
      .mockRejectedValueOnce(new Error('backend down'))
      .mockRejectedValueOnce(new RevalidateError(401))
    const queue = createRetryQueue(flush, 'revalidate tags')

    queue.add(['a'])
    await vi.advanceTimersByTimeAsync(250)
    await vi.advanceTimersByTimeAsync(5000)
    await vi.advanceTimersByTimeAsync(5000)

    expect(flush.mock.calls).toEqual([[['a']], [['a']]])
    error.mockRestore()
    vi.useRealTimers()
  })
})

describe('asset changes', () => {
  test('changed assets invalidate the pages, symbols and collections publishing them in one lookup', async () => {
    const invalidateTags = vi.fn(async () => {})
    const publishingContent = vi.fn(async () => ({
      variants: [
        { rowId: VARIANT, affectedSlugPaths: [SLUG], affectedSymbolId: null },
        { rowId: VARIANT, affectedSlugPaths: [SLUG], affectedSymbolId: SYMBOL },
      ],
      collections: ['posts'],
    }))
    await handleAssetsChanged(
      ['asset-1', 'asset-2'],
      ctx({ invalidateTags, publishingContent }),
    )

    expect(publishingContent).toHaveBeenCalledExactlyOnceWith(
      ['asset-1', 'asset-2'],
      {
        endpoint: 'http://x/api/graphql',
        accessToken: 'token',
      },
    )
    expect(invalidateTags).toHaveBeenCalledWith([
      variantCacheTag(VARIANT),
      pageCacheTag(SLUG),
      documentsCacheTag(),
      symbolCacheTag(SYMBOL),
      collectionCacheTag('posts'),
      collectionItemsCacheTag('posts'),
    ])
  })

  test('a created asset is in no published content yet', () => {
    expect(changedAssetIds({ event: 'create', id: 'new' })).toEqual([])
    expect(changedAssetIds({ event: 'update', id: 'a' })).toEqual(['a'])
  })
})

describe('makePostInvalidator', () => {
  test('rejects a failed POST so the queue can retry it', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 503 }))
    const invalidate = makePostInvalidator('http://x/api/revalidate', 'secret')
    await expect(invalidate([pageCacheTag(SLUG)])).rejects.toMatchObject({
      status: 503,
      permanent: false,
    })
    fetchSpy.mockRestore()
  })

  test('skips the POST when there are no tags', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 200 }))
    const invalidate = makePostInvalidator('http://x/api/revalidate', 'secret')
    await invalidate([])
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })

  test('POSTs the tags with a bearer secret', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 200 }))
    const invalidate = makePostInvalidator('http://x/api/revalidate', 'secret')
    await invalidate([pageCacheTag(SLUG)])

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const [url, init] = fetchSpy.mock.calls[0]!
    const headers = init!.headers as Record<string, string>
    expect(url).toBe('http://x/api/revalidate')
    expect(init!.method).toBe('POST')
    expect(headers['authorization']).toBe('Bearer secret')
    expect(JSON.parse(init!.body as string)).toEqual({
      tags: [pageCacheTag(SLUG)],
    })
    fetchSpy.mockRestore()
  })

  test('splits tags into batches the revalidate route accepts', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 200 }))
    const invalidate = makePostInvalidator('http://x/api/revalidate', 'secret')
    await invalidate(
      Array.from({ length: MAX_REVALIDATE_TAGS + 1 }, (_, i) => `page:${i}`),
    )

    const sizes = fetchSpy.mock.calls.map(
      ([, init]) => JSON.parse(init!.body as string).tags.length,
    )
    expect(sizes).toEqual([MAX_REVALIDATE_TAGS, 1])
    fetchSpy.mockRestore()
  })
})
