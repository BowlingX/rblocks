import type { ReactNode } from 'react'

import { describe, expect, expectTypeOf, it } from 'vitest'
import * as z from 'zod'

import type { CollectionItem } from '#content/collections/types.js'
import type { ProseMirrorNode } from '#schema/prosemirror.js'
import type { PropsOf } from '#schema/type-utils.js'
import type { CMSFieldMetaWithControl } from '#schema/types.js'

import { defineCollection } from '#schema/collection.js'
import { defineComponent } from '#schema/component.js'
import { field } from '#schema/fields/index.js'
import { getFieldMeta } from '#schema/schema-utils.js'
import { createFormSchemaProps } from '#ui/form/json-form/json-schema/index.js'

import { ITEM_CONTROL_NAME } from '../reference/control-names.js'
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
  })

  it('lets editors filter by reference with the item picker', () => {
    const list = collectionQuery(posts, {
      editable: { where: ['category', 'kind', 'featured'] },
    }) as unknown as z.ZodLazy<z.ZodDefault<z.ZodObject>>
    const where = list.unwrap().unwrap().shape[
      'where'
    ] as z.ZodDefault<z.ZodObject>
    const category = where.unwrap().shape['category'] as z.ZodType
    expect(
      (getFieldMeta(category) as CMSFieldMetaWithControl).control?.name,
    ).toBe(ITEM_CONTROL_NAME)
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
