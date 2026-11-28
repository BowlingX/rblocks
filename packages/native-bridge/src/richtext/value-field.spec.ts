import { defineCollection, field } from '@rblocks/core/schema'
import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { valueFieldOf } from './value-field.js'

const posts = defineCollection({
  name: 'posts',
  label: 'Posts',
  titleField: 'title',
  fields: z.object({
    title: field.string({ label: 'Title' }),
    teaser: field
      .richtext({
        label: 'Teaser',
        placeholder: 'A line for the list',
        singleBlock: { tag: 'paragraph' },
      })
      .optional(),
    sections: field.array(
      field.object({
        body: field.richtext({ label: 'Body', assets: {} }),
      }),
      { label: 'Sections' },
    ),
  }),
})

const collections = { posts }

function ref(fieldPath: string, collection = 'posts') {
  return { collection, itemId: null, fieldPath }
}

describe('valueFieldOf', () => {
  it("reads a field's blocks, assets, placeholder and label, in lists too", () => {
    expect(valueFieldOf(collections, ref('teaser'))).toMatchObject({
      singleBlock: { tag: 'paragraph' },
      assets: null,
      placeholder: 'A line for the list',
      label: 'Teaser',
    })
    expect(valueFieldOf(collections, ref('sections.0.body'))).toMatchObject({
      singleBlock: null,
      assets: {},
      placeholder: null,
      label: 'Body',
    })
  })

  it('refuses a path that names no richtext field, and another collection', () => {
    for (const [path, collection] of [
      ['title', 'posts'],
      ['sections.0.missing', 'posts'],
      ['teaser', 'pages'],
    ] as const) {
      expect(() => valueFieldOf(collections, ref(path, collection))).toThrow(
        expect.objectContaining({ code: 'not_found' }),
      )
    }
    expect(() => valueFieldOf(undefined, ref('teaser'))).toThrow(
      expect.objectContaining({ code: 'not_found' }),
    )
  })
})
