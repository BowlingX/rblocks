import { describe, expectTypeOf, it } from 'vitest'
import * as z from 'zod'

import { asset } from '#fields/asset/asset.js'
import { link } from '#fields/link/link.js'
import { reference } from '#fields/reference/reference.js'
import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'
import { defineLookup } from '#schema/lookups.js'

import type {
  CollectionIndexedKey,
  CollectionSortKey,
  CollectionWhere,
  ExpandPath,
} from './types.js'

const hotels = defineLookup({ name: 'hotels', value: z.string() })

const faqs = defineCollection({
  name: 'faqs',
  titleField: 'question',
  sortable: true,
  fields: z.object({ question: field.string() }),
})

const topics = defineCollection({
  name: 'topics',
  titleField: 'name',
  parentField: 'parent',
  slugField: 'slug',
  fields: z.object({
    name: field.string(),
    slug: field.string(),
    parent: reference('topics', { index: true }),
  }),
})

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  fields: z.object({
    title: field.string({ index: 'unique' }),
    body: field.richtext(),
    views: field.number({ index: true }).optional(),
    featured: field.boolean({ index: true }),
    publishedAt: field.date({ index: true }),
    category: field.enum({ options: ['news', 'guide'], index: true }),
    owner: field.uuid({ index: true }),
    cover: asset({ index: true }),
    related: link({ multiple: true, index: true }),
    hotels: field.lookup(hotels, { multiple: true, index: true }),
    faq: reference(faqs, { index: true }),
    faqs: reference(faqs, { multiple: true, index: true }),
    topic: reference(topics, { index: true }),
    tags: field.array(field.string({ index: true })),
    seo: field.object({
      slug: field.string({ index: true }),
      note: field.string(),
    }),
    cta: field.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('link'),
        label: field.string({ index: true }),
      }),
      z.object({ kind: z.literal('none') }),
    ]),
    note: field.string(),
  }),
})

describe('collection query types', () => {
  it('keys exactly the indexed fields, nested ones dot-separated', () => {
    expectTypeOf<CollectionIndexedKey<typeof posts>>().toEqualTypeOf<
      | 'title'
      | 'views'
      | 'featured'
      | 'publishedAt'
      | 'category'
      | 'owner'
      | 'cover'
      | 'related'
      | 'hotels'
      | 'faq'
      | 'faqs'
      | 'topic'
      | 'tags'
      | 'seo.slug'
      | 'cta.label'
    >()
  })

  it('types conditions by field value', () => {
    type Where = CollectionWhere<typeof posts>
    expectTypeOf<{ category: 'news' }>().toExtend<Where>()
    expectTypeOf<{ category: 'blog' }>().not.toExtend<Where>()
    expectTypeOf<{ views: { gte: 10 } }>().toExtend<Where>()
    expectTypeOf<{ featured: { gt: true } }>().not.toExtend<Where>()
    expectTypeOf<{ publishedAt: { gte: Date } }>().toExtend<Where>()
    expectTypeOf<{ cover: string; $id: { in: string[] } }>().toExtend<Where>()
    expectTypeOf<{ faqs: { in: string[] } }>().toExtend<Where>()
    expectTypeOf<{ note: string }>().not.toExtend<Where>()
    expectTypeOf<{ faq: null; views: null }>().toExtend<Where>()
    expectTypeOf<{ faqs: null }>().not.toExtend<Where>()
  })

  it('sorts by single-valued, non-boolean fields and the system orders', () => {
    expectTypeOf<CollectionSortKey<typeof posts>>().toEqualTypeOf<
      | 'title'
      | 'views'
      | 'publishedAt'
      | 'category'
      | 'owner'
      | 'cover'
      | 'faq'
      | 'topic'
      | 'seo.slug'
      | 'cta.label'
      | '$id'
      | '$createdAt'
      | '$updatedAt'
    >()
    expectTypeOf<'$order'>().toExtend<CollectionSortKey<typeof faqs>>()
  })

  it('negates conditions and combines them with $or and $not one level deep', () => {
    type Where = CollectionWhere<typeof posts>
    expectTypeOf<{
      views: { ne: 3; exists: true }
      category: { notIn: ['news'] }
    }>().toExtend<Where>()
    expectTypeOf<{ tags: { all: ['a', 'b']; ne: 'c' } }>().toExtend<Where>()
    expectTypeOf<{ views: { all: [1] } }>().not.toExtend<Where>()
    expectTypeOf<{
      $or: [{ featured: true }, { views: { gte: 10 } }]
      $not: { category: 'news' }
    }>().toExtend<Where>()
    expectTypeOf<{
      $or: [{ $not: { featured: true } }]
    }>().not.toExtend<Where>()
    expectTypeOf<{ topic: { within: string[] } }>().toExtend<Where>()
    expectTypeOf<{ $within: string[] }>().toExtend<
      CollectionWhere<typeof topics>
    >()
  })

  it('filters and sorts by publish time only in publishable collections', () => {
    const news = defineCollection({
      name: 'news',
      titleField: 'title',
      publishable: true,
      fields: z.object({ title: field.string() }),
    })
    expectTypeOf<{
      $createdAt: { gte: Date }
      $updatedAt: string
      $publishedAt: { lt: string }
    }>().toExtend<CollectionWhere<typeof news>>()
    expectTypeOf<'$publishedAt'>().toExtend<CollectionSortKey<typeof news>>()
    expectTypeOf<{ $publishedAt: string }>().not.toExtend<
      CollectionWhere<typeof posts>
    >()
  })

  it('takes tree orders, subtrees and slug paths only where a tree has them', () => {
    type Where = CollectionWhere<typeof posts>
    expectTypeOf<{ topic: { within: string } }>().toExtend<Where>()
    expectTypeOf<{ faq: { within: string } }>().not.toExtend<Where>()
    expectTypeOf<{ $within: string }>().not.toExtend<Where>()
    expectTypeOf<{ $notWithin: string }>().not.toExtend<Where>()
    expectTypeOf<{
      $within: string
      $slugPath: { in: string[] }
    }>().toExtend<CollectionWhere<typeof topics>>()
    expectTypeOf<'$tree'>().toExtend<CollectionSortKey<typeof topics>>()
    expectTypeOf<'$tree'>().not.toExtend<CollectionSortKey<typeof posts>>()
    expectTypeOf<'$ancestors' | 'parent.$ancestors'>().toExtend<
      ExpandPath<typeof topics>
    >()
    expectTypeOf<'topic.$ancestors'>().toExtend<ExpandPath<typeof posts>>()
    expectTypeOf<'$ancestors' | 'faq.$ancestors'>().not.toExtend<
      ExpandPath<typeof posts>
    >()
  })
})
