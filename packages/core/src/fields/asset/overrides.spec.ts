import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { field } from '#schema'

import { anchor } from './anchor.js'
import { effectiveMetadata, pickOverridable } from './overrides.js'

const schema = field
  .object({
    copyright: field.string({ label: 'Copyright' }).optional(),
    rating: z.number().optional(),
    featured: field.boolean(),
    position: anchor(),
    credits: field.array(field.string()).optional(),
  })
  .refine((value) => value.rating !== 0)

describe('pickOverridable', () => {
  it('picks from a refined object, which zod refuses to `.pick()`', () => {
    const { schema: picked } = pickOverridable(schema, [
      'copyright',
      'position',
    ])

    expect(picked.safeParse({ position: 'se' }).success).toBe(true)
    expect(picked.safeParse({ position: 'middle' }).success).toBe(false)
    expect(picked.safeParse({ rating: 3 }).success).toBe(false)
  })

  it('throws on a defaulted, non-scalar, reserved or unknown key', () => {
    for (const key of ['featured', 'credits', 'altText', 'missing']) {
      expect(() => pickOverridable(schema, [key])).toThrow(key)
    }
  })
})

describe('effectiveMetadata', () => {
  const asset = { copyright: 'A', rating: 1 }
  const override = { copyright: 'B', rating: 5, removed: 'x' }

  it('applies only keys that are still overridable', () => {
    expect(effectiveMetadata(asset, override, ['copyright'])).toEqual({
      copyright: 'B',
      rating: 1,
    })
  })

  it('merges a dot path override into a copy of the nested metadata', () => {
    const nested = { copyright: 'A', credit: { agency: 'ACME' } }
    const merged = effectiveMetadata(
      nested,
      { 'credit.author': 'Jane', 'seo.title': 'T' },
      ['credit.author', 'seo.title'],
    )

    expect(merged).toEqual({
      copyright: 'A',
      credit: { agency: 'ACME', author: 'Jane' },
      seo: { title: 'T' },
    })
    expect(nested.credit).toEqual({ agency: 'ACME' })
    expect(effectiveMetadata(nested, {}, ['credit.author'])).toBe(nested)
  })

  it('stays null while the asset record is absent', () => {
    expect(effectiveMetadata(null, override, ['copyright'])).toBeNull()
  })
})
