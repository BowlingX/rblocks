import type { ExternalFieldMeta } from '@rblocks/core/schema'

import { collectionQuery } from '@rblocks/core/fields'
import {
  defineCollection,
  defineComponent,
  field,
  getFieldMeta,
} from '@rblocks/core/schema'
import { describe, expect, it, vi } from 'vitest'

import type { App } from '../define.js'

import { registerApp } from '../apps.js'
import { collectionQueryResolver } from './collection-query.js'

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))
vi.mock('./collections.js', () => ({
  cachedCollectionQueries: async (_appId: string, queries: unknown[]) =>
    queries.map(() => ({
      status: 'fulfilled',
      value: { items: [], nextCursor: null },
    })),
}))
vi.mock('./read.js', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  propsConfigOf: () => ({ resolve: async () => [] }),
}))

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  publicRead: true,
  fields: field.object({ title: field.string({ index: true }) }),
})

const list = collectionQuery(posts, { orderBy: 'title' })
const config = (getFieldMeta(list) as ExternalFieldMeta).resolverConfig as {
  first: number
}

describe('collectionQueryResolver', () => {
  it('reads only for collection fields the app declares', async () => {
    registerApp({
      id: 'collection-query',
      schemaRegistry: {
        latest: defineComponent({
          type: 'latest',
          props: field.object({ posts: list }),
        }),
      },
      documentTypeRegistry: {},
      collections: { posts },
    } as unknown as App)
    const resolver = collectionQueryResolver('collection-query')
    const results = await resolver.adapter(
      [
        { value: {}, config },
        { value: {}, config: { ...config, first: 500 } },
      ],
      { signal: new AbortController().signal },
    )
    expect(results).toEqual([
      { items: [], nextCursor: null },
      { $resolveError: 'The app declares no such collection field' },
    ])
  })
})
