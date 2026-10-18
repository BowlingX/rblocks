import type { ReactNode } from 'react'

import { createIntl } from 'react-intl'
import { describe, expect, expectTypeOf, it } from 'vitest'
import * as z from 'zod'

import type { CollectionItem } from '#content/collections/types.js'
import type { ProseMirrorNode } from '#schema/prosemirror.js'
import type { PropsOf } from '#schema/type-utils.js'
import type { CMSFieldMetaWithControl, EnumFieldMeta } from '#schema/types.js'

import { deLocaleModule } from '#app/intl/locales/de.js'
import { defineCollection } from '#schema/collection.js'
import { defineComponent } from '#schema/component.js'
import { isSchemaFieldLabel } from '#schema/field-messages.js'
import { field } from '#schema/fields/index.js'
import { getFieldMeta } from '#schema/schema-utils.js'
import { createFormSchemaProps } from '#ui/form/json-form/json-schema/index.js'
import { localizeUiSchema } from '#ui/form/json-form/json-schema/ui-messages.js'

import { fieldLabelResolver } from '../list-field/field-labels.js'
import { DEFAULT_LABELS, messages } from '../list-field/list-field.lang.js'
import { ITEM_LIST_CONTROL_NAME } from '../reference/control-names.js'
import { itemReference } from '../reference/helpers.js'
import { reference } from '../reference/reference.js'
import { collectionPick } from './collection-pick.js'
import { collectionQuery } from './collection-query.js'

const categories = defineCollection({
  name: 'categories',
  titleField: 'name',
  publicRead: true,
  fields: z.object({ name: field.string() }),
})

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  publicRead: true,
  fields: z.object({
    title: field.string({ index: true }),
    body: field.richtext(),
    featured: field.boolean({ index: true }),
    kind: field.enum({ options: ['news', 'guide'], index: true }),
    category: reference(categories, { label: 'Category', index: true }),
  }),
})

describe('collectionQuery', () => {
  it('reports every part that does not fit the collection at once', () => {
    const drafts = defineCollection({
      name: 'drafts',
      titleField: 'title',
      fields: z.object({ title: field.string() }),
    })
    expect(() =>
      collectionQuery(drafts, {
        first: 501,
        editable: { where: ['title' as never] },
      }),
    ).toThrow(
      /publicRead[\s\S]*from 1 to 500[\s\S]*filter "title" is not an indexed field/u,
    )
    expect(() =>
      collectionQuery(posts, {
        fields: ['title'],
        expand: ['category' as never],
        editable: { where: ['title' as never] },
      }),
    ).toThrow(
      /expand "category" does not start at a read field[\s\S]*filter "title" needs a reference, option or boolean field/u,
    )
    expect(() =>
      collectionQuery(posts, {
        where: {
          $or: [{ featured: true }, { kind: 'news' }],
          $not: { title: 'a' },
          $id: { ne: 'b' },
          $createdAt: { gte: '2026-01-01' },
          $updatedAt: { gte: '2026-01-01' },
          featured: false,
          title: { ne: 'c' },
        },
        editable: { where: ['category', 'kind'] },
      }),
    ).toThrow(/at most 8 conditions per object/u)
    expect(() =>
      collectionQuery(posts, {
        expand: [{ path: 'category', fields: [] }],
        resolve: ['category.name' as never],
      }),
    ).toThrow(
      /resolve "category.name" is no read field of an item or an expanded item/u,
    )
  })

  it('does not mistake inherited names for fixed filters', () => {
    const flags = defineCollection({
      name: 'flags',
      titleField: 'title',
      publicRead: true,
      fields: z.object({
        title: field.string({ index: true }),
        __defineGetter__: field.boolean({ index: true }),
      }),
    })
    expect(() =>
      collectionQuery(flags, {
        where: { title: 'a' },
        editable: { where: ['__defineGetter__'] },
      }),
    ).not.toThrow()
  })

  it('lets editors filter by several references with the item picker', () => {
    const list = collectionQuery(posts, {
      editable: { where: ['category', 'kind', 'featured'] },
    }) as unknown as z.ZodLazy<z.ZodDefault<z.ZodObject>>
    const where = list.unwrap().unwrap().shape[
      'where'
    ] as z.ZodDefault<z.ZodObject>
    const category = where.unwrap().shape['category'] as z.ZodType
    expect(
      (getFieldMeta(category) as CMSFieldMetaWithControl).control?.name,
    ).toBe(ITEM_LIST_CONTROL_NAME)
  })

  it('orders a tree in tree order and lets editors include the items below a chosen one', () => {
    const topics = defineCollection({
      name: 'topics',
      titleField: 'name',
      publicRead: true,
      parentField: 'parent',
      fields: z.object({
        name: field.string(),
        parent: reference('topics', { label: 'Parent', index: true }),
      }),
    })
    const list = collectionQuery(topics, {
      editable: { where: ['parent'], orderBy: ['$tree'] },
    }) as unknown as z.ZodLazy<z.ZodDefault<z.ZodObject>>
    const { shape } = list.unwrap().unwrap()
    expect((shape['within'] as z.ZodType).parse({})).toEqual({
      parent: true,
    })
    expect(
      (getFieldMeta(shape['orderBy'] as z.ZodType) as EnumFieldMeta).enumNames,
    ).toEqual(['Tree order'])
    expect(() =>
      collectionQuery(posts, { editable: { orderBy: ['$tree' as never] } }),
    ).toThrow('order "$tree" is not a sortable field')
  })

  it('orders publishable collections by publish time only', () => {
    const news = defineCollection({
      name: 'news',
      titleField: 'title',
      publishable: true,
      publicRead: true,
      fields: z.object({ title: field.string() }),
    })
    const list = collectionQuery(news, {
      editable: { orderBy: ['$publishedAt'] },
    }) as unknown as z.ZodLazy<z.ZodDefault<z.ZodObject>>
    expect(
      (
        getFieldMeta(
          list.unwrap().unwrap().shape['orderBy'] as z.ZodType,
        ) as EnumFieldMeta
      ).enumNames,
    ).toEqual(['Published'])
    expect(() =>
      collectionQuery(posts, {
        editable: { orderBy: ['$publishedAt' as never] },
      }),
    ).toThrow('order "$publishedAt" is not a sortable field')
  })

  it('renders as a form of its editable controls', () => {
    const { uiSchema } = createFormSchemaProps(
      z.object({
        posts: collectionQuery(posts, {
          editable: {
            where: ['category'],
            orderBy: ['title'],
            first: { max: 9 },
          },
        }),
        picked: collectionPick(posts, { max: 3 }),
      }),
    )
    expect(uiSchema['posts']).toMatchObject({ 'ui:field': 'ExternalField' })
    expect(uiSchema['picked']).toMatchObject({ 'ui:field': 'ExternalField' })
  })

  it('labels its controls in the form language and in English for exports', () => {
    const props = z.object({
      posts: collectionQuery(posts, {
        editable: {
          where: ['featured'],
          orderBy: ['$createdAt', 'title'],
          direction: true,
          first: { max: 9 },
        },
      }),
      picked: collectionPick(posts, { max: 3 }),
    })
    const germanPosts = defineCollection({
      name: 'posts',
      titleField: 'title',
      publicRead: true,
      fields: z.object({
        title: field.string({ label: 'Titel', index: true }),
        featured: field.boolean({ label: 'Hervorgehoben', index: true }),
      }),
    })
    const intl = createIntl({ locale: 'de', messages: deLocaleModule.messages })
    const resolveFieldLabel = fieldLabelResolver({
      collections: { posts: germanPosts },
      documentTypes: {},
    })
    const uiSchema = localizeUiSchema(
      createFormSchemaProps(props).uiSchema,
      (source) =>
        isSchemaFieldLabel(source)
          ? resolveFieldLabel(source)
          : intl.formatMessage(source),
    )
    expect(uiSchema['posts']).toMatchObject({
      where: {
        'ui:title': 'Filter',
        featured: { 'ui:title': 'Hervorgehoben' },
      },
      orderBy: {
        'ui:title': 'Reihenfolge',
        'ui:enumNames': ['Erstellt', 'Titel'],
      },
      direction: {
        'ui:title': 'Richtung',
        'ui:enumNames': ['Aufsteigend', 'Absteigend'],
      },
      first: { 'ui:title': 'Anzahl der Einträge' },
    })
    expect(uiSchema['picked']).toMatchObject({
      items: { 'ui:title': 'Einträge' },
    })

    const exported = JSON.stringify(z.toJSONSchema(props, { io: 'input' }))
    expect(exported).toContain('"title":"Filters"')
    expect(exported).not.toContain('defaultMessage')
    expect(Object.values(DEFAULT_LABELS)).toEqual(
      Object.values(messages).map(({ defaultMessage }) => defaultMessage),
    )
  })

  it('stores at most `max` picked items', () => {
    const picked = collectionPick(posts, {
      max: 2,
    }) as unknown as z.ZodLazy<z.ZodType>
    const items = (ids: string[]) => ({
      items: ids.map((id) => itemReference('posts', id)),
    })
    const [a, b, c] = [
      '01a12fcb-f7c1-7212-aa25-f4c047f8b9ee',
      '01a12fcb-f7e1-7582-8622-efa9d3fd6282',
      '01a12fcb-f7e1-76aa-999c-2514298e86bb',
    ]
    expect(picked.unwrap().safeParse(items([a, b])).success).toBe(true)
    expect(picked.unwrap().safeParse(items([a, b, c])).success).toBe(false)
  })

  it('is refused as a collection item field', () => {
    expect(() =>
      defineCollection({
        name: 'pages',
        titleField: 'title',
        fields: z.object({
          title: field.string(),
          posts: collectionQuery(posts),
        }),
      }),
    ).toThrow(/cannot list collection items/u)
  })

  it('types the prop as a page of read, expanded and resolved items', () => {
    const list = defineComponent({
      type: 'list',
      props: z.object({
        posts: collectionQuery(posts, {
          fields: ['title', 'body', 'category'],
          expand: ['category'],
          resolve: ['body'],
        }),
      }),
    })
    type Item = NonNullable<
      PropsOf<typeof list>['posts']['data']
    >['items'][number]
    expectTypeOf<Item['data']['body']>().toEqualTypeOf<ProseMirrorNode>()
    expectTypeOf<Item['props']['body']>().toEqualTypeOf<ReactNode>()
    expectTypeOf<
      NonNullable<Item['data']['category']>['item']
    >().toEqualTypeOf<CollectionItem<typeof categories> | null>()
  })
})
