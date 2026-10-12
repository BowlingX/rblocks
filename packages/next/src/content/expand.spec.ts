import type { CollectionItem } from '@rblocks/core/content'

import { itemReference, reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'

import type { App } from '../define.js'

import { registerApp } from '../apps.js'
import { createContentApi } from './index.js'

const { LIVE } = vi.hoisted(() => ({
  LIVE: new Map<string, object>(),
}))

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))
vi.mock('./source.js', () => ({ publishedContentSource: {} }))
vi.mock('@rblocks/core/content', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  createCollectionClient: () => ({
    find: async ({ where }: { where: { $id: { in: string[] } } }) => ({
      items: where.$id.in.flatMap((id) => LIVE.get(id) ?? []),
      nextCursor: null,
    }),
  }),
}))

const categories = defineCollection({
  name: 'categories',
  titleField: 'name',
  fields: field.object({ name: field.string() }),
})

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  fields: field.object({
    title: field.string(),
    category: reference(categories),
    related: reference(categories, { multiple: true }),
  }),
})

const item = <T extends object>(id: string, data: T) => ({
  id,
  data,
  revision: 1,
  status: 'published' as const,
  orderIndex: null,
  createdAt: '2026-10-12T00:00:00Z',
  updatedAt: '2026-10-12T00:00:00Z',
  publishedAt: null,
})

describe('expand', () => {
  it('adds the live item each reference points at, null when none is live', async () => {
    const collections = { categories, posts }
    registerApp({ id: 'default', collections } as unknown as App)
    LIVE.set('c1', item('c1', { name: 'News' }))
    const content = createContentApi({ collections })

    const [post] = await content.collections.posts.expand(
      [
        item('p1', {
          title: 'Hello',
          category: itemReference('categories', 'c1'),
          related: [
            itemReference('categories', 'c1'),
            itemReference('categories', 'c2'),
          ],
        }),
      ],
      ['category', 'related'],
    )

    expect(post?.data.category?.item?.data.name).toBe('News')
    expect(post?.data.related.map((ref) => ref.item?.id ?? null)).toEqual([
      'c1',
      null,
    ])
    expectTypeOf<
      NonNullable<NonNullable<typeof post>['data']['category']>['item']
    >().toEqualTypeOf<CollectionItem<typeof categories> | null>()
  })
})
