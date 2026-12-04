import { describe, expectTypeOf, it } from 'vitest'
import * as z from 'zod'

import { asset } from '#fields/asset/asset.js'
import { link } from '#fields/link/link.js'
import { reference } from '#fields/reference/reference.js'
import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'
import { defineLookup } from '#schema/lookups.js'

import type {
  CollectionFieldKey,
  CollectionIndexedKey,
  CollectionItem,
  CollectionSortKey,
  CollectionUniqueKey,
  CollectionWhere,
  ExpandedItem,
  ExpandEntry,
  ExpandPath,
  ItemResolvePath,
  ItemWithProps,
  ReferenceFieldKey,
  ReferrerFieldKey,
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

  it('keys upserts on the unique fields only', () => {
    expectTypeOf<CollectionUniqueKey<typeof posts>>().toEqualTypeOf<'title'>()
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
    expectTypeOf<{ $publishedAt: { exists: false } }>().toExtend<
      CollectionWhere<typeof news>
    >()
    expectTypeOf<{ $updatedAt: { exists: true } }>().not.toExtend<
      CollectionWhere<typeof news>
    >()
    expectTypeOf<{ $publishedAt: string }>().not.toExtend<
      CollectionWhere<typeof posts>
    >()
  })

  it('filters by publish status only in publishable collections', () => {
    const news = defineCollection({
      name: 'news',
      titleField: 'title',
      publishable: true,
      fields: z.object({ title: field.string() }),
    })
    type Where = CollectionWhere<typeof news>
    expectTypeOf<{ $status: 'changed' }>().toExtend<Where>()
    expectTypeOf<{ $status: { in: ['draft', 'changed'] } }>().toExtend<Where>()
    expectTypeOf<{ $not: { $status: { ne: 'published' } } }>().toExtend<Where>()
    expectTypeOf<{ $status: 'live' }>().not.toExtend<Where>()
    expectTypeOf<{ $status: { exists: true } }>().not.toExtend<Where>()
    expectTypeOf<{ $status: 'draft' }>().not.toExtend<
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

const authors = defineCollection({
  name: 'authors',
  titleField: 'name',
  fields: z.object({
    name: field.string(),
    bio: field.string(),
    mentor: reference('authors'),
  }),
})

const pages = defineCollection({
  name: 'pages',
  titleField: 'title',
  fields: z.object({
    title: field.string(),
    hero: field.object({ author: reference(authors, { index: true }) }),
    sections: field.array(
      field.discriminatedUnion('kind', [
        z.object({ kind: z.literal('quote'), by: reference(authors) }),
        z.object({ kind: z.literal('text'), body: field.string() }),
      ]),
    ),
    sidebar: field.object({ topic: reference(topics) }).optional(),
    links: field.array(
      z.union([
        z.object({ to: reference(authors) }),
        z.object({ to: reference(topics) }),
      ]),
    ),
    blocks: field.array(
      field.discriminatedUnion('kind', [
        z.object({
          kind: z.literal('columns'),
          columns: field.array(
            field.object({ author: reference(authors).optional() }),
          ),
        }),
        z.object({ kind: z.literal('text') }),
      ]),
    ),
  }),
})

type PageItem<E extends ExpandEntry<typeof pages>> = ExpandedItem<
  typeof pages,
  CollectionFieldKey<typeof pages>,
  E
>

type HeroAuthor<E extends ExpandEntry<typeof pages>> =
  PageItem<E>['data']['hero']['author'] extends infer V
    ? V extends { item: infer N }
      ? N
      : never
    : never

describe('nested expand types', () => {
  it('keys reference fields through objects, lists, union branches and wrappers, except where branches disagree', () => {
    expectTypeOf<ReferenceFieldKey<typeof pages>>().toEqualTypeOf<
      'hero.author' | 'sections.by' | 'sidebar.topic' | 'blocks.columns.author'
    >()
    expectTypeOf<
      ReferrerFieldKey<typeof pages, typeof authors>
    >().toEqualTypeOf<'hero.author'>()
    expectTypeOf<{ 'hero.author': { in: string[] } }>().toExtend<
      CollectionWhere<typeof pages>
    >()
  })

  it('expands nested keys up to three hops, starting at read fields', () => {
    expectTypeOf<
      'hero.author.mentor.mentor' | 'sidebar.topic.$ancestors' | 'sections.by'
    >().toExtend<ExpandPath<typeof pages>>()
    expectTypeOf<'hero.author.mentor.mentor.mentor'>().not.toExtend<
      ExpandPath<typeof pages>
    >()
    expectTypeOf<'sections.by'>().not.toExtend<
      ExpandPath<typeof pages, 'title' | 'hero'>
    >()
    expectTypeOf<{
      path: 'hero.author'
      fields: readonly ['name']
    }>().toExtend<ExpandEntry<typeof pages>>()
    expectTypeOf<{
      path: 'hero.author'
      fields: readonly ['bio']
    }>().toExtend<ExpandEntry<typeof pages>>()
    expectTypeOf<{
      path: 'sidebar.topic'
      fields: readonly ['bio']
    }>().not.toExtend<ExpandEntry<typeof pages>>()
  })

  it('narrows expanded items to the entry fields plus the fields deeper hops continue through', () => {
    expectTypeOf<
      HeroAuthor<{ path: 'hero.author'; fields: readonly ['name'] }>
    >().toEqualTypeOf<CollectionItem<typeof authors, 'name'> | null>()
    type Continued = NonNullable<
      HeroAuthor<
        | { path: 'hero.author'; fields: readonly ['name'] }
        | 'hero.author.mentor'
      >
    >
    expectTypeOf<keyof Continued['data']>().toEqualTypeOf<'name' | 'mentor'>()
    expectTypeOf<
      NonNullable<Continued['data']['mentor']>['item']
    >().toEqualTypeOf<CollectionItem<typeof authors> | null>()
    expectTypeOf<
      HeroAuthor<
        'hero.author' | { path: 'hero.author'; fields: readonly ['name'] }
      >
    >().toEqualTypeOf<CollectionItem<typeof authors> | null>()
  })

  it('expands references inside list entries of one union branch', () => {
    type Section = PageItem<'sections.by'>['data']['sections'][number]
    expectTypeOf<
      NonNullable<Extract<Section, { kind: 'quote' }>['by']>['item']
    >().toEqualTypeOf<CollectionItem<typeof authors> | null>()
    expectTypeOf<Extract<Section, { kind: 'text' }>>().toEqualTypeOf<{
      readonly __id?: string
      kind: 'text'
      body: string
    }>()
  })

  it('resolves dot paths into nested expanded items only', () => {
    type Item = PageItem<'hero.author'>
    expectTypeOf<'title' | 'hero.author.bio'>().toExtend<
      ItemResolvePath<typeof pages, Item>
    >()
    expectTypeOf<'sections.by.name'>().not.toExtend<
      ItemResolvePath<typeof pages, Item>
    >()
    expectTypeOf<
      NonNullable<
        NonNullable<
          ItemWithProps<
            typeof pages,
            Item,
            'hero.author.bio'
          >['data']['hero']['author']
        >['item']
      >['props']['bio']
    >().toEqualTypeOf<string>()
  })
})

const menus = defineCollection({
  name: 'menus',
  titleField: 'name',
  fields: z.object({
    name: field.string(),
    body: field.richtext(),
    tags: field.array(field.string()),
    links: field.array(
      field.object({
        label: field.string(),
        children: field.array(field.object({ label: field.string() })),
      }),
    ),
    footer: field
      .object({ columns: field.array(field.object({ title: field.string() })) })
      .optional(),
    hero: field
      .discriminatedUnion('kind', [
        z.object({ kind: z.literal('text'), text: field.string() }),
        z.object({
          kind: z.literal('slides'),
          slides: field.array(field.object({ title: field.string() })),
        }),
      ])
      .nullable(),
  }),
})

describe('collection item data', () => {
  type Data = CollectionItem<typeof menus>['data']
  type Link = Data['links'][number]

  it('types an optional __id on object array items, as block props do', () => {
    expectTypeOf<Link['__id']>().toEqualTypeOf<string | undefined>()
    expectTypeOf<Link['children'][number]['__id']>().toEqualTypeOf<
      string | undefined
    >()
    expectTypeOf<
      NonNullable<Data['footer']>['columns'][number]['__id']
    >().toEqualTypeOf<string | undefined>()
    expectTypeOf<
      Extract<Data['hero'], { kind: 'slides' }>['slides'][number]['__id']
    >().toEqualTypeOf<string | undefined>()
    expectTypeOf<Extract<Data['hero'], null>>().toEqualTypeOf<null>()
  })

  it('leaves primitive arrays, richtext and optional keys as they are', () => {
    expectTypeOf<Data['tags']>().toEqualTypeOf<string[]>()
    expectTypeOf<Data['body']>().toEqualTypeOf<
      z.output<typeof menus.fields>['body']
    >()
    expectTypeOf<{
      name: string
      body: Data['body']
      tags: []
      links: []
      hero: null
    }>().toExtend<Data>()
  })
})
