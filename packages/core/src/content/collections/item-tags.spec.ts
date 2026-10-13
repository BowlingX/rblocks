import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { itemReference } from '#fields/reference/helpers.js'
import { reference } from '#fields/reference/reference.js'
import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'

import { expandPaths } from './expand.js'
import { identifiesItem, itemTagIds } from './item-tags.js'

const tags = defineCollection({
  name: 'tags',
  titleField: 'name',
  fields: z.object({ name: field.string() }),
})

const pages = defineCollection({
  name: 'pages',
  titleField: 'title',
  parentField: 'parent',
  slugField: 'slug',
  fields: z.object({
    title: field.string({ index: true }),
    slug: field.string(),
    parent: reference('pages', { index: true }),
    seo: field.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('custom'),
        handle: field.string({ index: 'unique' }),
      }),
      z.object({ kind: z.literal('auto') }),
    ]),
    tag: reference(tags),
  }),
})

describe('item tags', () => {
  it('names one item only by a single identifying key compared with a string', () => {
    expect(
      [
        { where: { $id: 'a' } },
        { where: { $slugPath: 'a/b' } },
        { where: { 'seo.handle': { eq: 'x' } } },
        { where: { $id: 'a', title: 'b' } },
        { where: { title: 'b' } },
        { where: { $id: { in: ['a'] } } },
        { where: { $id: 'a' }, search: 'x' },
        {},
      ].map((read) => identifiesItem(pages, read)),
    ).toEqual([true, true, true, false, false, false, false, false])
  })

  it('collects the items with the ids above them and every expanded reference, found or not', () => {
    const item = {
      id: 'p',
      data: {
        parent: {
          ...itemReference('pages', 'q'),
          item: { id: 'q', data: {}, tree: { ids: ['q'] } },
        },
        tag: { ...itemReference('tags', 't'), item: null },
      },
      tree: { ids: ['q', 'p'] },
    }
    expect(
      itemTagIds(pages, [item], expandPaths(pages, ['parent', 'tag'])),
    ).toEqual(['p', 'q', 't'])
  })
})
