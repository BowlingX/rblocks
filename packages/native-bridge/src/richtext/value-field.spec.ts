import { defineCollection, defineDocument, field } from '@rblocks/core/schema'
import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import type { SchemaRef } from '#protocol'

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

const article = defineDocument({
  type: 'article',
  meta: field.object({ summary: field.richtext({ label: 'Summary' }) }),
})

const schemas = { collections: { posts }, documentTypes: { article } }

const POSTS: SchemaRef = { kind: 'collection', collection: 'posts' }

function ofType(type: string): SchemaRef {
  return { kind: 'documentType', type }
}

function ref(fieldPath: string, schema = POSTS) {
  return { schema, itemId: null, fieldPath }
}

describe('valueFieldOf', () => {
  it("reads a field's blocks, assets, placeholder and label, in lists too", () => {
    expect(valueFieldOf(schemas, ref('teaser'))).toMatchObject({
      singleBlock: { tag: 'paragraph' },
      assets: null,
      placeholder: 'A line for the list',
      label: 'Teaser',
    })
    expect(valueFieldOf(schemas, ref('sections.0.body'))).toMatchObject({
      singleBlock: null,
      assets: {},
      placeholder: null,
      label: 'Body',
    })
  })

  it("reads a field of a document type's properties", () => {
    expect(
      valueFieldOf(schemas, ref('summary', ofType('article'))),
    ).toMatchObject({ label: 'Summary' })
  })

  it('refuses a path that names no richtext field, and a schema the site lacks', () => {
    for (const [path, schema] of [
      ['title', POSTS],
      ['sections.0.missing', POSTS],
      ['teaser', { kind: 'collection', collection: 'pages' }],
      ['summary', ofType('landing')],
    ] as const) {
      expect(() => valueFieldOf(schemas, ref(path, schema))).toThrow(
        expect.objectContaining({ code: 'not_found' }),
      )
    }
    expect(() => valueFieldOf({}, ref('teaser'))).toThrow(
      expect.objectContaining({ code: 'not_found' }),
    )
  })
})
