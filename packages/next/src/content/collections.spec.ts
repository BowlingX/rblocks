import {
  collectionCacheTag,
  collectionItemCacheTag,
  collectionItemsCacheTag,
} from '@rblocks/core/content'
import { itemReference, reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'
import { cacheLife, cacheTag } from 'next/cache'
import { PHASE_PRODUCTION_BUILD } from 'next/constants'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { App } from '../define.js'

import { registerApp } from '../apps.js'
import { parseEnv } from '../env.js'
import {
  cachedCollection,
  cachedCollectionQueries,
  propsConfigOf,
} from './collections.js'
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

  it('tags a read naming one item by the items it found and expanded, and keeps collection tags for misses and listings', async () => {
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

  it('serves nothing for a while when the CMS is unreachable during the build', async () => {
    process.env['NEXT_PHASE'] = PHASE_PRODUCTION_BUILD
    vi.spyOn(console, 'error').mockImplementation(() => {})
    find.mockRejectedValue(new Error('down'))
    count.mockRejectedValue(new Error('down'))
    const cached = cachedCollection('collections', posts)
    await expect(cached.find()).resolves.toEqual(page)
    await expect(cached.count()).resolves.toBe(0)
    expect(cacheLife).toHaveBeenCalledWith('cms-unreachable')
  })

  it('resolves items like component props', async () => {
    const cached = cachedCollection('collections', posts)
    const [item] = await cached.resolve([
      { id: 'p1', data: { title: 'Hello', category: null } },
    ])
    expect(item?.props).toEqual({ title: 'Hello', category: null })
  })
})

describe('cachedCollectionQueries', () => {
  it('caches a batch with a transient failure briefly and keeps only failure messages', async () => {
    readBatch.mockResolvedValue([
      { status: 'fulfilled', value: page },
      { status: 'rejected', reason: new TypeError('fetch failed') },
    ])
    await expect(
      cachedCollectionQueries('collections', [
        { collection: 'posts' },
        { collection: 'categories' },
      ]),
    ).resolves.toEqual([
      { status: 'fulfilled', value: page },
      { status: 'rejected', reason: 'fetch failed' },
    ])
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
