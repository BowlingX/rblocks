import {
  type DocumentItem,
  type MetasOf,
  collectionCacheTag,
  documentsCacheTag,
} from '@rblocks/core/content'
import { reference } from '@rblocks/core/fields'
import { defineCollection, defineDocument, field } from '@rblocks/core/schema'
import { cacheLife, cacheTag } from 'next/cache'
import { PHASE_PRODUCTION_BUILD } from 'next/constants'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { App } from '../define.js'

import { registerApp } from '../apps.js'
import { cachedDocuments } from './documents.js'

const find = vi.fn()
const count = vi.fn()

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))
vi.mock('../server.js', () => ({
  serviceTokenClient: () => ({
    getAccessToken: async () => 'token',
    invalidate: vi.fn(),
  }),
}))
vi.mock('@rblocks/core/content', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  createDocumentClient: () => ({ find, count }),
}))

const topics = defineCollection({
  name: 'topics',
  titleField: 'name',
  publicRead: true,
  parentField: 'parent',
  fields: field.object({
    name: field.string(),
    parent: reference('topics', { index: true }),
  }),
})

const documentTypeRegistry = {
  page: defineDocument({
    type: 'page',
    meta: field.object({
      title: field.string(),
      noIndex: field.boolean(),
    }),
    defaultMeta: () => ({ title: 'Untitled' }),
  }),
}

registerApp({
  id: 'documents',
  documentTypeRegistry,
  resolve: vi.fn(async () => []),
  resolveDocumentHref: undefined,
  onDegraded: vi.fn(),
} as unknown as App)

const documents = cachedDocuments<typeof documentTypeRegistry>('documents')

const postRegistry = {
  post: defineDocument({
    type: 'post',
    meta: field.object({ topic: reference(topics, { index: true }) }),
  }),
}

registerApp({
  id: 'documents-posts',
  documentTypeRegistry: postRegistry,
} as unknown as App)

const posts = cachedDocuments<typeof postRegistry>('documents-posts')

const page = (slugPath: string, ancestors?: string[]) => ({
  id: `doc-${slugPath}`,
  type: 'page',
  name: slugPath,
  data: {},
  variant: { id: `v-${slugPath}` },
  tree: { ids: [], slugPath },
  ...(ancestors && {
    ancestors: ancestors.map((path) => ({ variant: { id: `v-${path}` } })),
  }),
})

const tags = () => vi.mocked(cacheTag).mock.calls.flat()

afterEach(() => {
  vi.clearAllMocks()
  delete process.env['NEXT_PHASE']
})

describe('cachedDocuments', () => {
  it('resolves metadata inside the published cache and invalidates it on document changes', async () => {
    const item: DocumentItem<MetasOf<typeof documentTypeRegistry>> = {
      ...page('resolved'),
      name: 'Resolved',
      type: 'page',
      data: { title: 'Resolved', noIndex: false },
      status: 'published',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      publishedAt: '2026-01-01T00:00:00Z',
      variant: {
        id: 'v-resolved',
        name: 'Default',
        startAt: null,
        endAt: null,
      },
    }
    const [resolved] = await documents.resolve([item])
    expect(resolved?.props).toEqual({ title: 'Resolved', noIndex: false })
    expect(cacheTag).toHaveBeenCalledWith(documentsCacheTag())
  })

  it('tags listings, counts and misses with the document listings tag', async () => {
    find.mockResolvedValueOnce({ items: [page('a')], nextCursor: null })
    find.mockResolvedValueOnce({ items: [], nextCursor: null })
    count.mockResolvedValueOnce(3)

    await documents.find({ where: { $type: 'page' } })
    await documents.findOne({ where: { $slugPath: 'missing' } })
    await documents.count()

    expect(tags()).toEqual([
      documentsCacheTag(),
      documentsCacheTag(),
      documentsCacheTag(),
    ])
  })

  it('tags listings filtering a meta reference within a tree with that collection', async () => {
    find.mockResolvedValueOnce({ items: [], nextCursor: null })
    count.mockResolvedValueOnce(0)

    await posts.find({
      where: { $type: 'post', topic: { within: 'news' } },
    })
    await posts.count({
      where: { $type: 'post', topic: { within: 'news' } },
    })

    expect(tags()).toEqual([
      documentsCacheTag(),
      collectionCacheTag('topics'),
      documentsCacheTag(),
      collectionCacheTag('topics'),
    ])
  })

  it('tags a page found by its slug path with its lookup tags, variant and, when read, its ancestors', async () => {
    find.mockResolvedValueOnce({
      items: [page('about/team', ['about'])],
      nextCursor: null,
    })

    await documents.findOne({
      where: { $slugPath: 'about/team', $type: 'page' },
      expand: ['$ancestors'],
    })

    expect(tags()).toEqual([
      'page:about/team',
      'subtree:about',
      'variant:v-about/team',
      'page:about',
      'variant:v-about',
    ])
  })

  it('shares one cache entry between arguments that read the same pages', async () => {
    find.mockResolvedValue({ items: [], nextCursor: null })

    await documents.find({
      where: { $slugPath: '/about/' },
      fields: ['title', 'noIndex'],
      context: { at: new Date('2031-01-01T00:00:00Z') },
    })

    expect(find).toHaveBeenCalledWith({
      where: { $slugPath: 'about' },
      fields: ['noIndex', 'title'],
      context: { at: '2031-01-01T00:00:00.000Z' },
    })
  })

  it('answers an empty page, cached briefly, when the CMS is unreachable during a build', async () => {
    process.env['NEXT_PHASE'] = PHASE_PRODUCTION_BUILD
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    find.mockRejectedValueOnce(new Error('down'))

    await expect(documents.find()).resolves.toEqual({
      items: [],
      nextCursor: null,
    })
    expect(tags()).toEqual([documentsCacheTag()])
    expect(cacheLife).toHaveBeenCalledWith('cms-unreachable')
    error.mockRestore()
  })
})
