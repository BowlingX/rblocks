import { ITEM_REFERENCE_SCHEMA_ID, reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'
import { expect, it } from 'vitest'
import * as z from 'zod'

import { projectCollectionRegistry } from './collections.js'

const topics = defineCollection({
  name: 'topics',
  titleField: 'title',
  publishable: true,
  sortable: true,
  parentField: 'parent',
  slugField: 'slug',
  fields: z.object({
    title: field.string(),
    slug: field.string(),
    parent: reference('topics', { index: true, onDelete: 'remove' }),
  }),
})

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  defaultValues: () => ({ featured: true }),
  fields: z.object({
    title: field.string(),
    slug: field.string({ index: 'unique' }),
    featured: field.boolean({ index: true }),
    since: field.datetime({ index: true }),
    topic: reference(topics, { index: true, onDelete: 'remove' }),
    related: reference('posts', { multiple: true, index: true }),
    blocks: z.array(
      field.discriminatedUnion('kind', [
        z.object({ kind: z.literal('quote'), source: reference(topics) }),
        z.object({ kind: z.literal('text'), body: field.string() }),
      ]),
    ),
  }),
})

const [topicsDescriptor, postsDescriptor] = projectCollectionRegistry({
  topics,
  posts,
})

it('lists the system keys and sort orders a tree collection takes', () => {
  expect(topicsDescriptor).toMatchObject({
    name: 'topics',
    publishable: true,
    sortable: true,
    parentField: 'parent',
    slugField: 'slug',
    indexed: [{ key: 'parent', kind: 'uuid', within: true }],
    systemKeys: [
      '$id',
      '$createdAt',
      '$updatedAt',
      '$publishedAt',
      '$status',
      '$within',
      '$notWithin',
      '$slugPath',
    ],
    sortKeys: [
      'parent',
      '$id',
      '$createdAt',
      '$updatedAt',
      '$publishedAt',
      '$order',
      '$tree',
    ],
  })
})

it('sorts by single-valued non-boolean keys of a flat collection only', () => {
  expect(postsDescriptor?.indexed).toEqual([
    { key: 'featured', kind: 'boolean' },
    { key: 'related', kind: 'uuid', multiple: true },
    { key: 'since', kind: 'time' },
    { key: 'slug', kind: 'text', unique: true },
    { key: 'topic', kind: 'uuid', within: true },
  ])
  expect(postsDescriptor?.systemKeys).toEqual([
    '$id',
    '$createdAt',
    '$updatedAt',
  ])
  expect(postsDescriptor?.sortKeys).toEqual([
    'since',
    'slug',
    'topic',
    '$id',
    '$createdAt',
    '$updatedAt',
  ])
})

it('reports item references written as ids, also inside union branches', () => {
  expect(postsDescriptor?.references).toEqual([
    { path: 'topic', kind: 'item', multiple: false, collection: 'topics' },
    { path: 'related', kind: 'item', multiple: true, collection: 'posts' },
    {
      path: 'blocks.*.source',
      kind: 'item',
      multiple: false,
      collection: 'topics',
      branches: [{ path: ['blocks', '*'], key: 'kind', values: ['quote'] }],
    },
  ])
  const defs = postsDescriptor?.dataSchema['$defs'] as Record<
    string,
    { description?: string; properties?: unknown }
  >
  expect(defs[`${ITEM_REFERENCE_SCHEMA_ID}_topics`]).toEqual({
    type: 'object',
    description: expect.stringContaining('find_collection_items'),
  })
})

it('names the fields that drop references to a deleted item', () => {
  expect(topicsDescriptor?.removedOnDelete).toEqual([
    { collection: 'topics', field: 'parent' },
    { collection: 'posts', field: 'topic' },
  ])
  expect(postsDescriptor?.removedOnDelete).toEqual([])
})

it('keeps defaults and leaves out a provider that throws', () => {
  expect(postsDescriptor?.defaultValues).toEqual({ featured: true })
  const [broken] = projectCollectionRegistry({
    broken: defineCollection({
      name: 'broken',
      titleField: 'title',
      defaultValues: () => {
        throw new Error('no defaults')
      },
      fields: z.object({ title: field.string() }),
    }),
  })
  expect(broken).not.toHaveProperty('defaultValues')
})
