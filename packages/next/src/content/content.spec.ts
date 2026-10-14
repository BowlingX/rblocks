import type { CollectionItem } from '@rblocks/core/content'

import { defineCollection, defineDocument, field } from '@rblocks/core/schema'
import { describe, expectTypeOf, it } from 'vitest'

import { createContentApi } from './index.js'

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  fields: field.object({
    title: field.string(),
    views: field.number({ index: true }),
  }),
})

describe('createContentApi', () => {
  it('types each registered collection', () => {
    const content = createContentApi({ collections: { posts } })
    expectTypeOf(content.collections).toHaveProperty('posts')
    type Find = Parameters<typeof content.collections.posts.find>[0]
    expectTypeOf<{ where: { views: { gte: 3 } } }>().toExtend<Find>()
    expectTypeOf<{ where: { title: 'x' } }>().not.toExtend<Find>()
    expectTypeOf<
      Awaited<ReturnType<typeof content.collections.posts.findOne>>
    >().toEqualTypeOf<CollectionItem<typeof posts> | null>()
    expectTypeOf<CollectionItem<typeof posts>['data']>().toEqualTypeOf<{
      title: string
      views: number
    }>()
    type Post = CollectionItem<typeof posts>
    type Resolved = Awaited<
      ReturnType<typeof content.collections.posts.resolve<Post>>
    >[number]
    expectTypeOf<Resolved['props']>().toEqualTypeOf<{
      title: string
      views: number
    }>()
    type Picked = Awaited<
      ReturnType<typeof content.collections.posts.resolve<Post, 'title'>>
    >[number]
    expectTypeOf<Picked['props']>().toEqualTypeOf<{ title: string }>()
  })
})

describe('createContentApi documents', () => {
  it('types pages by the registered document types, reading live content at a moment only', () => {
    const documentTypeRegistry = {
      page: defineDocument({
        type: 'page',
        meta: field.object({ title: field.string() }),
      }),
      post: defineDocument({
        type: 'post',
        meta: field.object({ title: field.string(), date: field.string() }),
      }),
    }
    const content = createContentApi({ collections: {}, documentTypeRegistry })
    const typed = async () => {
      const { items } = await content.documents.find({
        where: { $type: 'post' },
      })
      return items[0]!
    }
    type Post = Awaited<ReturnType<typeof typed>>
    expectTypeOf<Post['type']>().toEqualTypeOf<'post'>()
    expectTypeOf<Post['data']>().toEqualTypeOf<{
      title: string
      date: string
    }>()
    type Find = NonNullable<Parameters<typeof content.documents.find>[0]>
    expectTypeOf<{ context: { at: Date } }>().toExtend<Find>()
    expectTypeOf<{ context: { variants: ['v1'] } }>().not.toExtend<Find>()
    type Resolved = Awaited<
      ReturnType<typeof content.documents.resolve<Post, 'date'>>
    >[number]
    expectTypeOf<Resolved['props']>().toEqualTypeOf<{ date: string }>()
  })
})
