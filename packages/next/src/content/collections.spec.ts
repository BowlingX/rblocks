import { GraphQLRequestError, NetworkRequestError } from '@rblocks/core/cms'
import {
  collectionCacheTag,
  collectionItemCacheTag,
  collectionItemsCacheTag,
} from '@rblocks/core/content'
import { ErrorCode } from '@rblocks/core/errors'
import { itemReference, reference } from '@rblocks/core/fields'
import { logger } from '@rblocks/core/logger'
import { defineCollection, field } from '@rblocks/core/schema'
import { cacheLife, cacheTag } from 'next/cache'
import { PHASE_PRODUCTION_BUILD } from 'next/constants'
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'

import type { App } from '../define.js'

import { registerApp } from '../apps.js'
import { parseEnv } from '../env.js'
import { cachedCollection, cachedCollectionQueries } from './collections.js'
import { propsConfigOf } from './read.js'
import { publishedContentSource } from './source.js'

const find = vi.fn()
const count = vi.fn()
const readBatch = vi.fn()
const getAccessToken = vi.fn(async () => 'token')

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))
vi.mock('../server.js', () => ({
  serviceTokenClient: () => ({ getAccessToken, invalidate: vi.fn() }),
}))
vi.mock('@rblocks/core/content', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  createCollectionClient: () => ({ find, count }),
  createCollectionBatchReader: () => readBatch,
}))

const categories = defineCollection({
  name: 'categories',
  titleField: 'name',
  publicRead: true,
  fields: field.object({ name: field.string() }),
})

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  publicRead: true,
  fields: field.object({
    title: field.string({ index: true }),
    slug: field.string({ index: 'unique' }),
    category: reference(categories, { index: true }),
    hero: field.object({ category: reference(categories) }),
    tags: reference(categories, { multiple: true }),
  }),
})

const onDegraded = vi.fn()
const resolve = vi.fn(async () => [])

registerApp({
  id: 'collections',
  collections: { categories, posts },
  resolve,
  resolveDocumentHref: undefined,
  onDegraded,
} as unknown as App)

const page = { items: [], nextCursor: null }

const unsynced = new GraphQLRequestError(
  'GraphQL errors: unknown collection',
  200,
  [{ message: 'unknown collection', code: ErrorCode.CollectionUnknown }],
)

afterEach(() => {
  vi.clearAllMocks()
  delete process.env['NEXT_PHASE']
})

describe('cachedCollection', () => {
  it('tags a read with the collections it reads and names its referrers', async () => {
    find.mockResolvedValue(page)
    const cached = cachedCollection('collections', categories)
    await expect(
      cached.find({
        referencedBy: { latest: { collection: posts, field: 'category' } },
      }),
    ).resolves.toEqual(page)
    expect(vi.mocked(cacheTag).mock.calls.flat().toSorted()).toEqual(
      [
        collectionCacheTag('categories'),
        collectionCacheTag('posts'),
      ].toSorted(),
    )
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        referencedBy: {
          latest: expect.objectContaining({ collection: 'posts' }),
        },
      }),
    )
  })

  it('tags a read naming one item by the items it found and expanded, and keeps collection tags for misses, listings and reads with too many items', async () => {
    const tags = () => vi.mocked(cacheTag).mock.calls.flat().toSorted()
    const post = {
      id: 'p',
      data: {
        slug: 'a',
        category: {
          ...itemReference('categories', 'c'),
          item: { id: 'c', data: { name: 'C' }, tree: { ids: ['r', 'c'] } },
        },
      },
      tree: null,
    }
    const cached = cachedCollection('collections', posts)
    find.mockResolvedValue({ items: [post], nextCursor: null })
    await cached.findOne({ where: { slug: { eq: 'a' } }, expand: ['category'] })
    expect(tags()).toEqual(
      [
        collectionItemCacheTag('p'),
        collectionItemCacheTag('c'),
        collectionItemCacheTag('r'),
        collectionItemsCacheTag('posts'),
        collectionItemsCacheTag('categories'),
      ].toSorted(),
    )

    vi.mocked(cacheTag).mockClear()
    await cached.findOne({ where: { title: 'a' } })
    find.mockResolvedValue(page)
    await cached.get('missing')
    expect(tags()).toEqual([
      collectionCacheTag('posts'),
      collectionCacheTag('posts'),
    ])

    vi.mocked(cacheTag).mockClear()
    const tagged = Array.from({ length: 130 }, (_, index) => ({
      ...itemReference('categories', `t${index}`),
      item: null,
    }))
    find.mockResolvedValue({
      items: [{ ...post, data: { slug: 'a', tags: tagged } }],
      nextCursor: null,
    })
    await cached.findOne({ where: { slug: 'a' }, expand: ['tags'] })
    expect(tags()).toEqual(
      [
        collectionCacheTag('categories'),
        collectionCacheTag('posts'),
      ].toSorted(),
    )
  })

  it('keeps the collection tag of a read naming one item when it reads referrers within the item', async () => {
    find.mockResolvedValue({
      items: [{ id: 'c', data: { name: 'C' }, tree: { ids: ['c'] } }],
      nextCursor: null,
    })
    await cachedCollection('collections', categories).findOne({
      where: { $id: 'c' },
      referencedBy: {
        latest: { collection: posts, field: 'category', within: true },
      },
    } as never)
    expect(vi.mocked(cacheTag).mock.calls.flat().toSorted()).toEqual(
      [
        collectionItemsCacheTag('categories'),
        collectionCacheTag('posts'),
        collectionCacheTag('categories'),
        collectionItemCacheTag('c'),
      ].toSorted(),
    )
  })

  it('tags the collections of within conditions inside $or and $not', async () => {
    find.mockResolvedValue(page)
    await cachedCollection('collections', posts).find({
      where: { $or: [{ category: { within: 'c' } }, { $id: 'p' }] },
    } as never)
    expect(vi.mocked(cacheTag).mock.calls.flat().toSorted()).toEqual(
      [
        collectionCacheTag('categories'),
        collectionCacheTag('posts'),
      ].toSorted(),
    )
  })

  it.each([
    [
      'the CMS is unreachable during the build',
      () => {
        process.env['NEXT_PHASE'] = PHASE_PRODUCTION_BUILD
        return new Error('down')
      },
    ],
    ['the backend does not know the collection yet', () => unsynced],
  ])('serves nothing for a while when %s', async (_, failure) => {
    const error = failure()
    find.mockRejectedValue(error)
    count.mockRejectedValue(error)
    const cached = cachedCollection('collections', posts)
    await expect(cached.find()).resolves.toEqual(page)
    await expect(cached.count()).resolves.toBe(0)
    expect(cacheLife).toHaveBeenCalledWith('cms-unreachable')
    expect(cacheTag).toHaveBeenCalledWith(collectionCacheTag('posts'))
  })

  it('warns once per collection the backend does not know yet', async () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {})
    onTestFinished(() => warn.mockRestore())
    find.mockRejectedValue(unsynced)
    const cached = cachedCollection('collections', categories)
    await cached.find()
    await cached.find()
    expect(warn).toHaveBeenCalledOnce()
  })

  it('throws other failures outside the build', async () => {
    find.mockRejectedValue(new Error('down'))
    await expect(cachedCollection('collections', posts).find()).rejects.toThrow(
      'down',
    )
    expect(cacheLife).not.toHaveBeenCalled()
  })

  it('resolves items like component props', async () => {
    const cached = cachedCollection('collections', posts)
    const [item] = await cached.resolve([
      { id: 'p1', data: { title: 'Hello', category: null } },
    ])
    expect(item?.props).toEqual({ title: 'Hello', category: null })
    expect(cacheTag).toHaveBeenCalledWith(collectionCacheTag('posts'))
  })
})

describe('cachedCollectionQueries', () => {
  it('caches a batch with a transient failure briefly and keeps only failure messages', async () => {
    readBatch.mockResolvedValue([
      { status: 'fulfilled', value: page },
      {
        status: 'rejected',
        reason: new NetworkRequestError(
          'GraphQL request',
          new TypeError('fetch failed'),
        ),
      },
    ])
    await expect(
      cachedCollectionQueries('collections', [
        { collection: 'posts' },
        { collection: 'categories' },
      ]),
    ).resolves.toEqual([
      { status: 'fulfilled', value: page },
      {
        status: 'rejected',
        reason: 'GraphQL request failed: fetch failed',
      },
    ])
    expect(cacheLife).toHaveBeenCalledWith('cms-unreachable')
  })

  it('caches a batch briefly while the backend does not know a collection', async () => {
    readBatch.mockResolvedValue([{ status: 'rejected', reason: unsynced }])
    await cachedCollectionQueries('collections', [{ collection: 'posts' }])
    expect(cacheLife).toHaveBeenCalledWith('cms-unreachable')
  })

  it('tags batch reads with the collections their nested expand entries reach', async () => {
    readBatch.mockResolvedValue([{ status: 'fulfilled', value: page }])
    await cachedCollectionQueries('collections', [
      {
        collection: 'posts',
        expand: [{ path: 'hero.category', fields: ['name'] }],
      },
    ])
    expect(vi.mocked(cacheTag).mock.calls.flat().toSorted()).toEqual(
      [
        collectionCacheTag('categories'),
        collectionCacheTag('posts'),
      ].toSorted(),
    )
  })

  it('rejects collections the app does not define', async () => {
    await expect(
      cachedCollectionQueries('collections', [{ collection: 'pages' }]),
    ).rejects.toThrow('defines no collection "pages"')
  })
})

describe('propsConfigOf', () => {
  it('resolves through the app and reports failures as degraded', async () => {
    const config = propsConfigOf('collections', 'items')
    await config.resolve([])
    config.onFailures?.([])
    expect(resolve).toHaveBeenCalledWith([])
    expect(onDegraded).toHaveBeenCalledWith('items', [])
    expect(config.resolveDocumentHref).toBeUndefined()
  })
})

describe('publishedContentSource', () => {
  it('reads the backend with the service token', async () => {
    expect(publishedContentSource.endpoint).toBe(parseEnv().BLOCKS_GRAPHQL_URL)
    await expect(publishedContentSource.tokens?.getAccessToken()).resolves.toBe(
      'token',
    )
  })
})
