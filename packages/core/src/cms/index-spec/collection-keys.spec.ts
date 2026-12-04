import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { reference } from '#fields/reference/reference.js'
import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'

import { buildContentIndexSpec } from './build.js'
import { describeCollectionKeys } from './collection-keys.js'

const categories = defineCollection({
  name: 'categories',
  titleField: 'title',
  sortable: true,
  parentField: 'parent',
  slugField: 'slug',
  fields: z.object({
    title: field.string(),
    slug: field.string(),
    parent: reference('categories', { index: true }),
  }),
})

const topics = defineCollection({
  name: 'topics',
  titleField: 'title',
  parentField: 'parent',
  fields: z.object({
    title: field.string(),
    parent: reference('topics', { index: true, onDelete: 'remove' }),
  }),
})

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  publishable: true,
  fields: z.object({
    title: field.string(),
    slug: field.string({ index: 'unique' }),
    featured: field.boolean({ index: true }),
    category: reference(categories, { index: true, onDelete: 'remove' }),
    related: reference('posts', { multiple: true, index: true }),
  }),
})

const spec = buildContentIndexSpec({
  collections: [categories, topics, posts],
})

describe('describeCollectionKeys', () => {
  it('sorts a flat collection by its single values and matches imports by its unique ones', () => {
    expect(describeCollectionKeys(posts, spec)).toEqual({
      indexed: [
        { key: 'category', kind: 'uuid', within: true },
        { key: 'featured', kind: 'boolean' },
        { key: 'related', kind: 'uuid', multiple: true },
        { key: 'slug', kind: 'text', unique: true },
      ],
      systemKeys: [
        '$id',
        '$createdAt',
        '$updatedAt',
        '$publishedAt',
        '$status',
      ],
      sortKeys: [
        'category',
        'slug',
        '$id',
        '$createdAt',
        '$updatedAt',
        '$publishedAt',
      ],
      upsertKeys: ['slug'],
      removedOnDelete: [],
      deletesSubtree: false,
    })
  })

  it('filters a tree by its subtrees and slug paths and orders it by hand and by tree', () => {
    expect(describeCollectionKeys(categories, spec)).toMatchObject({
      indexed: [{ key: 'parent', kind: 'uuid', within: true }],
      systemKeys: [
        '$id',
        '$createdAt',
        '$updatedAt',
        '$within',
        '$notWithin',
        '$slugPath',
      ],
      sortKeys: [
        'parent',
        '$id',
        '$createdAt',
        '$updatedAt',
        '$order',
        '$tree',
      ],
      upsertKeys: [],
      removedOnDelete: [{ collection: 'posts', field: 'category' }],
      deletesSubtree: true,
    })
  })

  it('keeps the items below a deleted one where its parent field lets go of them', () => {
    expect(describeCollectionKeys(topics, spec)).toMatchObject({
      removedOnDelete: [{ collection: 'topics', field: 'parent' }],
      deletesSubtree: false,
    })
  })

  it('describes no collection the spec leaves out', () => {
    expect(
      describeCollectionKeys(posts, buildContentIndexSpec({ collections: [] })),
    ).toBeUndefined()
  })
})
