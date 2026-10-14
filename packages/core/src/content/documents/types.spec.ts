import { describe, expectTypeOf, it } from 'vitest'
import * as z from 'zod'

import { defineDocument } from '#schema/document.js'
import { field } from '#schema/fields/index.js'

import type {
  DocumentFind,
  DocumentFieldKey,
  DocumentItem,
  DocumentWhere,
  MetasOf,
} from './types.js'

const registry = {
  page: defineDocument({
    type: 'page',
    meta: z.object({ title: field.string(), summary: field.string() }),
  }),
  post: defineDocument({
    type: 'post',
    meta: z.object({
      title: field.string(),
      date: field.string({ index: true }),
    }),
  }),
}

type Metas = MetasOf<typeof registry>

const find = (() =>
  Promise.reject(new Error('types only'))) as DocumentFind<Metas>

describe('document types', () => {
  it('narrows type and data by a top-level $type, keeping every type full without fields', () => {
    const typed = async () => {
      const posts = await find({ where: { $type: 'post' } })
      const some = await find({ where: { $type: { in: ['page', 'post'] } } })
      const all = await find()
      const unlike = await find({ where: { $not: { $type: 'page' } } })
      return {
        post: posts.items[0]!,
        some: some.items[0]!,
        all: all.items[0]!,
        unlike: unlike.items[0]!,
      }
    }
    type Found = Awaited<ReturnType<typeof typed>>
    expectTypeOf<Found['post']['type']>().toEqualTypeOf<'post'>()
    expectTypeOf<Found['post']['data']>().toEqualTypeOf<{
      title: string
      date: string
    }>()
    expectTypeOf<Found['some']>().toEqualTypeOf<DocumentItem<Metas>>()
    expectTypeOf<Found['all']>().toEqualTypeOf<DocumentItem<Metas>>()
    expectTypeOf<Found['unlike']>().toEqualTypeOf<DocumentItem<Metas>>()
  })

  it('reads fields every listed type has, none with an empty list, and ancestors with the same fields', () => {
    const typed = async () => {
      const titled = await find({ fields: ['title'], expand: ['$ancestors'] })
      const bare = await find({ fields: [] })
      return { titled: titled.items[0]!, bare: bare.items[0]! }
    }
    type Found = Awaited<ReturnType<typeof typed>>
    expectTypeOf<Found['titled']['data']>().toEqualTypeOf<{ title: string }>()
    expectTypeOf<Found['titled']['ancestors'][number]['data']>().toEqualTypeOf<{
      title: string
    }>()
    expectTypeOf<Found['bare']['data']>().toEqualTypeOf<{}>()
    expectTypeOf<DocumentFieldKey<Metas>>().toEqualTypeOf<'title'>()
    // @ts-expect-error `date` is not a field of every type
    const notShared = () => find({ fields: ['date'] })
    expectTypeOf(notShared).toBeFunction()
  })

  it('takes conditions and orders on indexed meta fields of a single $type only', () => {
    const typed = async () => {
      await find({
        where: { $type: 'post', date: { gte: '2026-01-01' } },
        orderBy: 'date',
      })
      // @ts-expect-error meta conditions need a single $type
      await find({ where: { date: '2026-01-01' } })
      // @ts-expect-error title is not indexed
      await find({ where: { $type: 'post', title: 'x' } })
      // @ts-expect-error meta orders need a single $type
      await find({ orderBy: 'date' })
    }
    expectTypeOf(typed).toBeFunction()
  })

  it('takes structural conditions without a single $type', () => {
    type Where = DocumentWhere<Metas>
    expectTypeOf<{ $parent: null; $within: ['a', 'b'] }>().toExtend<Where>()
    expectTypeOf<{
      $parent: { in: ['a'] }
      $slugPath: 'about/team'
    }>().toExtend<Where>()
    expectTypeOf<{
      $or: [{ $type: 'page' }, { $publishedAt: { gte: Date } }]
    }>().toExtend<Where>()
    expectTypeOf<{ $type: 'blog' }>().not.toExtend<Where>()
    expectTypeOf<{ title: 'About' }>().not.toExtend<Where>()
  })
})
