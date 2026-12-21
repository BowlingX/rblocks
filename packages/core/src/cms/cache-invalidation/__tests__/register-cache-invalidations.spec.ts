import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import type { HydratedPublish } from '#cms/publish/subscribe/index.js'

import { GraphQLRequestError } from '#cms/execute-graphql.js'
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

import {
  type CacheChange,
  changedAssetIds,
  collectionChangedTags,
  createInvalidationQueues,
  createRetryQueue,
  makePostInvalidator,
  publishTags,
  RevalidateError,
  variantChangedTags,
} from '../register-cache-invalidations.js'
import { MAX_REVALIDATE_TAGS } from '../revalidate-route.js'

const SLUG = 'products/about'
const VARIANT = '00000000-0000-7000-8000-00000000aaaa'
const SYMBOL = '00000000-0000-7000-8000-0000000000bb'
const ITEM = '00000000-0000-7000-8000-0000000000cc'

function hydrated(overrides: Partial<HydratedPublish>) {
  return {
    publishId: 'pub',
    affectedSlugs: [],
    affectedSubtreeSlugs: [],
    affectedVariantIds: [],
    affectedSymbolIds: [],
    affectedSymbolSlugs: [],
    affectedCollections: [],
    affectedCollectionItemIds: [],
    affectedBulkCollections: [],
    documentsChanged: false,
    ...overrides,
  }
}

describe('publishTags', () => {
  test('tags variant, slug and listings for an unpublish-shaped hydration', () => {
    expect(
      publishTags(
        hydrated({
          affectedSlugs: [SLUG],
          affectedVariantIds: [VARIANT],
          documentsChanged: true,
        }),
      ),
    ).toEqual([
      pageCacheTag(SLUG),
      variantCacheTag(VARIANT),
      documentsCacheTag(),
    ])
  })

  test('includes symbol, symbol slug, collection and collection item tags', () => {
    expect(
      publishTags(
        hydrated({
          affectedSymbolIds: [SYMBOL],
          affectedSymbolSlugs: ['layout/header'],
          affectedCollections: ['redirects', 'products'],
          affectedCollectionItemIds: [ITEM],
          affectedBulkCollections: ['products'],
        }),
      ),
    ).toEqual([
      symbolCacheTag(SYMBOL),
      symbolSlugCacheTag('layout/header'),
      collectionCacheTag('redirects'),
      collectionCacheTag('products'),
      collectionItemCacheTag(ITEM),
      collectionItemsCacheTag('products'),
    ])
  })

  test('drops tags inside an invalidated subtree', () => {
    expect(
      publishTags(
        hydrated({
          affectedSlugs: ['a', 'a/x', 'a/x/y', 'b'],
          affectedSubtreeSlugs: ['a', 'a/x', 'a/x/y'],
        }),
      ),
    ).toEqual([pageCacheTag('a'), pageCacheTag('b'), subtreeCacheTag('a')])
  })
})

describe('collectionChangedTags', () => {
  test('tags the listings with the changed items, or every item-tagged read when they are unknown', () => {
    const collection = {
      rowId: 'c',
      name: 'notes',
    }
    expect(
      collectionChangedTags({
        event: 'changed',
        collection,
        itemIds: [ITEM],
      }),
    ).toEqual([collectionCacheTag('notes'), collectionItemCacheTag(ITEM)])
    expect(
      collectionChangedTags({
        event: 'reindex',
        collection,
        itemIds: null,
      }),
    ).toEqual([collectionCacheTag('notes'), collectionItemsCacheTag('notes')])
    expect(
      collectionChangedTags({
        event: 'changed',
        collection: null,
        itemIds: null,
      }),
    ).toEqual([])
  })

  test('leaves the live reads alone after draft writes of a publishable collection', () => {
    expect(
      collectionChangedTags({
        event: 'draft',
        collection: { name: 'notes' },
        itemIds: [ITEM],
      }),
    ).toEqual([])
  })
})

describe('variantChangedTags', () => {
  test('tags variant, page and listings when a page variant window flips', () => {
    expect(
      variantChangedTags({
        id: VARIANT,
        variant: {
          rowId: VARIANT,
          affectedSlugPaths: [SLUG],
          affectedSymbolId: null,
        },
      }),
    ).toEqual([
      variantCacheTag(VARIANT),
      pageCacheTag(SLUG),
      documentsCacheTag(),
    ])
  })

  test('tags variant + symbol for a symbol-variant settings event', () => {
    expect(
      variantChangedTags({
        id: VARIANT,
        variant: {
          rowId: VARIANT,
          affectedSlugPaths: null,
          affectedSymbolId: SYMBOL,
        },
      }),
    ).toEqual([variantCacheTag(VARIANT), symbolCacheTag(SYMBOL)])
  })

  test('falls back to the payload id and the listings when the row is hidden or deleted', () => {
    expect(
      variantChangedTags({
        id: VARIANT,
        variant: null,
      }),
    ).toEqual([variantCacheTag(VARIANT), documentsCacheTag()])
  })

  test('filters null slug entries and keeps the empty homepage slug', () => {
    expect(
      variantChangedTags({
        id: VARIANT,
        variant: {
          rowId: VARIANT,
          affectedSlugPaths: [null, '', SLUG],
          affectedSymbolId: null,
        },
      }),
    ).toEqual([
      variantCacheTag(VARIANT),
      pageCacheTag(''),
      pageCacheTag(SLUG),
      documentsCacheTag(),
    ])
  })
})

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function respondWith(status: number) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(null, { status }))
}

function postAnswering(status: number) {
  respondWith(status)
  return makePostInvalidator('http://x/api/revalidate', 'secret')
}

const failWith = (error: Error) => async () => {
  throw error
}

describe('createRetryQueue', () => {
  test('invalidates the tags of every event in one window once, without duplicates', async () => {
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
  })

  test.each([
    ['a 401 revalidate POST', () => postAnswering(401), 1],
    ['a 503 revalidate POST', () => postAnswering(503), 4],
    [
      'a GraphQL error answer',
      () => failWith(new GraphQLRequestError('denied', 200, [])),
      1,
    ],
    [
      'a 502 GraphQL answer',
      () => failWith(new GraphQLRequestError('down', 502, [])),
      4,
    ],
  ])(
    'retries only transient failures: %s',
    async (_label, makeFlush, calls) => {
      const flush = vi.fn(makeFlush())
      createRetryQueue(flush, 'revalidate tags').add(['a'])
      await vi.advanceTimersByTimeAsync(20_000)
      expect(flush).toHaveBeenCalledTimes(calls)
    },
  )

  test('backs off a failed group when keys arrive during its flush', async () => {
    const flush = vi.fn(async (keys: string[]) => {
      await new Promise((resolve) => setTimeout(resolve, 100))
      if (keys.includes('a')) throw new RevalidateError(503)
    })
    const queue = createRetryQueue(flush, 'revalidate tags')

    queue.add(['a'])
    await vi.advanceTimersByTimeAsync(300)
    queue.add(['b'])
    await vi.advanceTimersByTimeAsync(4900)
    expect(flush).toHaveBeenCalledOnce()

    await vi.advanceTimersByTimeAsync(200)
    expect(flush).toHaveBeenLastCalledWith(['b', 'a'])
  })
})

const tokenClient = { getAccessToken: async () => 'token', invalidate() {} }

describe('createInvalidationQueues', () => {
  test('publishes and asset changes resolve into one tag POST, and a failed POST re-sends it without new lookups', async () => {
    const hydrate = vi.fn(async (publishId: string) =>
      publishId === 'pub-1'
        ? hydrated({ affectedVariantIds: [VARIANT], documentsChanged: true })
        : null,
    )
    const publishingContent = vi.fn(async () => ({
      variants: [
        { rowId: VARIANT, affectedSlugPaths: [SLUG], affectedSymbolId: null },
        { rowId: VARIANT, affectedSlugPaths: [SLUG], affectedSymbolId: SYMBOL },
      ],
      collections: ['posts'],
    }))
    const invalidateTags = vi
      .fn(async (_tags: string[]) => {})
      .mockRejectedValueOnce(new RevalidateError(503))
    const queues = createInvalidationQueues({
      graphqlUrl: 'http://x/api/graphql',
      tokenClient,
      invalidateTags,
      hydrate,
      publishingContent,
    })

    queues.publishQueue.add(['pub-1', 'pub-2'])
    queues.assetQueue.add(['asset-1', 'asset-2'])
    await vi.advanceTimersByTimeAsync(500)
    await vi.advanceTimersByTimeAsync(5000)

    const options = { endpoint: 'http://x/api/graphql', tokens: tokenClient }
    expect(hydrate.mock.calls).toEqual([
      ['pub-1', options],
      ['pub-2', options],
    ])
    expect(publishingContent).toHaveBeenCalledExactlyOnceWith(
      ['asset-1', 'asset-2'],
      options,
    )
    const tags = [
      variantCacheTag(VARIANT),
      documentsCacheTag(),
      pageCacheTag(SLUG),
      symbolCacheTag(SYMBOL),
      collectionCacheTag('posts'),
      collectionItemsCacheTag('posts'),
    ]
    expect(invalidateTags.mock.calls).toEqual([[tags], [tags]])
  })

  test('replays the publishes that finished since the earliest missed connection, past the ones already handled', async () => {
    const finishedSince = vi.fn(async () => ['pub-0', 'pub-1'])
    const hydrate = vi.fn(async () => hydrated({ affectedSlugs: [SLUG] }))
    const invalidateTags = vi.fn(async (_tags: string[]) => {})
    const { publishQueue, replayQueue } = createInvalidationQueues({
      graphqlUrl: 'http://x/api/graphql',
      tokenClient,
      invalidateTags,
      hydrate,
      finishedSince,
    })
    publishQueue.add(['pub-0'])
    await vi.advanceTimersByTimeAsync(1000)
    hydrate.mockClear()

    replayQueue.add(['2026-10-16T10:00:05.000Z', '2026-10-16T10:00:00.000Z'])
    await vi.advanceTimersByTimeAsync(1000)

    const options = { endpoint: 'http://x/api/graphql', tokens: tokenClient }
    expect(finishedSince).toHaveBeenCalledExactlyOnceWith(
      new Date('2026-10-16T10:00:00.000Z'),
      options,
    )
    expect(hydrate).toHaveBeenCalledExactlyOnceWith('pub-1', options)
    expect(invalidateTags).toHaveBeenCalledWith([pageCacheTag(SLUG)])
  })

  test('replays the changes missed since the earliest missed connection with the tags of their live events', async () => {
    const change = (fields: Partial<CacheChange>): CacheChange => ({
      __typename: 'CacheChange',
      topic: '',
      event: 'update',
      subjectId: null,
      itemIds: null,
      variant: null,
      collection: null,
      ...fields,
    })
    const changesSince = vi.fn(async () => [
      change({
        topic: 'document_variant:all',
        event: 'window',
        subjectId: VARIANT,
        variant: {
          __typename: 'DocumentVariant',
          rowId: VARIANT,
          affectedSlugPaths: [SLUG],
          affectedSymbolId: null,
        },
      }),
      change({
        topic: 'document_variant:all',
        event: 'delete',
        subjectId: 'gone',
      }),
      change({ topic: 'asset:published', subjectId: 'asset-1' }),
      change({ topic: 'document_index:changed', event: 'reindex' }),
      change({
        topic: 'collection:changed',
        event: 'changed',
        subjectId: 'c',
        collection: { __typename: 'Collection', rowId: 'c', name: 'notes' },
        itemIds: [ITEM],
      }),
    ])
    const publishingContent = vi.fn(async () => ({
      variants: [],
      collections: ['posts'],
    }))
    const invalidateTags = vi.fn(async (_tags: string[]) => {})
    const { changeReplayQueue } = createInvalidationQueues({
      graphqlUrl: 'http://x/api/graphql',
      tokenClient,
      invalidateTags,
      publishingContent,
      changesSince,
    })

    changeReplayQueue.add([
      '2026-10-16T10:00:05.000Z',
      '2026-10-16T10:00:00.000Z',
    ])
    await vi.advanceTimersByTimeAsync(1000)

    const options = { endpoint: 'http://x/api/graphql', tokens: tokenClient }
    expect(changesSince).toHaveBeenCalledExactlyOnceWith(
      new Date('2026-10-16T10:00:00.000Z'),
      options,
    )
    expect(publishingContent).toHaveBeenCalledExactlyOnceWith(
      ['asset-1'],
      options,
    )
    expect(
      new Set(invalidateTags.mock.calls.flatMap(([tags]) => tags)),
    ).toEqual(
      new Set([
        variantCacheTag(VARIANT),
        pageCacheTag(SLUG),
        documentsCacheTag(),
        variantCacheTag('gone'),
        collectionCacheTag('notes'),
        collectionItemCacheTag(ITEM),
        collectionCacheTag('posts'),
        collectionItemsCacheTag('posts'),
      ]),
    )
  })

  test('POSTs tags in chunks the revalidate route accepts and re-sends only a failed chunk', async () => {
    const invalidateTags = vi
      .fn(async (_tags: string[]) => {})
      .mockRejectedValueOnce(new RevalidateError(503))
    const { tagQueue } = createInvalidationQueues({
      graphqlUrl: 'http://x/api/graphql',
      tokenClient,
      invalidateTags,
    })

    tagQueue.add(
      Array.from({ length: MAX_REVALIDATE_TAGS + 1 }, (_, i) => `page:${i}`),
    )
    await vi.advanceTimersByTimeAsync(250)
    await vi.advanceTimersByTimeAsync(5000)

    expect(invalidateTags.mock.calls.map(([tags]) => tags.length)).toEqual([
      MAX_REVALIDATE_TAGS,
      1,
      MAX_REVALIDATE_TAGS,
    ])
  })
})

test('a created asset is in no published content yet', () => {
  expect(changedAssetIds({ event: 'create', id: 'new' })).toEqual([])
  expect(changedAssetIds({ event: 'update', id: 'a' })).toEqual(['a'])
})

test('makePostInvalidator POSTs the tags with a bearer secret', async () => {
  const fetchSpy = respondWith(200)
  await makePostInvalidator(
    'http://x/api/revalidate',
    'secret',
  )([pageCacheTag(SLUG)])

  expect(fetchSpy).toHaveBeenCalledTimes(1)
  const [url, init] = fetchSpy.mock.calls[0]!
  const headers = init!.headers as Record<string, string>
  expect(url).toBe('http://x/api/revalidate')
  expect(init!.method).toBe('POST')
  expect(headers['authorization']).toBe('Bearer secret')
  expect(JSON.parse(init!.body as string)).toEqual({
    tags: [pageCacheTag(SLUG)],
  })
})
