import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'

import { reference } from './reference.js'
import { referenceFieldTarget, referenceKeys } from './targets.js'

const tags = defineCollection({
  name: 'tags',
  titleField: 'name',
  fields: z.object({ name: field.string() }),
})

const authors = defineCollection({
  name: 'authors',
  titleField: 'name',
  fields: z.object({ name: field.string() }),
})

describe('reference keys', () => {
  it('keys references through objects, lists, union branches and wrappers; null where branches point at different collections', () => {
    const pages = defineCollection({
      name: 'pages',
      titleField: 'title',
      fields: z.object({
        title: field.string(),
        hero: field.object({ author: reference(authors) }).optional(),
        blocks: field.array(
          z.union([
            z.object({ kind: z.literal('a'), ref: reference(authors) }),
            z.object({ kind: z.literal('b'), ref: reference(tags) }),
            z.object({ kind: z.literal('c'), by: reference(authors) }),
          ]),
        ),
      }),
    })

    expect(Object.fromEntries(referenceKeys(pages.fields))).toEqual({
      'hero.author': { segments: ['hero', 'author'], target: authors },
      'blocks.ref': null,
      'blocks.by': { segments: ['blocks', 'by'], target: authors },
    })
    expect(referenceFieldTarget(pages, 'blocks.by')).toBe(authors)
    expect(referenceFieldTarget(pages, 'blocks.ref')).toBeUndefined()
  })
})
