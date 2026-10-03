import { asset, link } from '@rblocks/core/fields'
import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { collectReferenceFields } from './reference-fields.js'

describe('collectReferenceFields', () => {
  it('reports nothing for a schema without reference fields', () => {
    const props = z.object({ title: z.string(), count: z.number() })
    expect(collectReferenceFields(props)).toEqual([])
  })

  it('reports single and multiple asset fields', () => {
    const props = z.object({
      image: asset(),
      gallery: asset({ multiple: true }),
    })
    expect(collectReferenceFields(props)).toEqual([
      { path: 'image', kind: 'asset', multiple: false },
      { path: 'gallery', kind: 'asset', multiple: true },
    ])
  })

  it('reports single and multiple link fields', () => {
    const props = z.object({
      cta: link(),
      related: link({ multiple: true }),
    })
    expect(collectReferenceFields(props)).toEqual([
      { path: 'cta', kind: 'link', multiple: false },
      { path: 'related', kind: 'link', multiple: true },
    ])
  })

  it('finds fields nested in objects and arrays', () => {
    const props = z.object({
      header: z.object({ logo: asset() }),
      slides: z.array(z.object({ image: asset(), target: link() })),
    })
    expect(collectReferenceFields(props)).toEqual([
      { path: 'header.logo', kind: 'asset', multiple: false },
      { path: 'slides.*.image', kind: 'asset', multiple: false },
      { path: 'slides.*.target', kind: 'link', multiple: false },
    ])
  })

  it('reports every union option at the path they share, with its branch', () => {
    const props = z.object({
      media: z.union([
        z.object({ image: asset() }),
        z.object({ image: link() }),
      ]),
    })
    expect(collectReferenceFields(props)).toEqual([
      {
        path: 'media.image',
        kind: 'asset',
        multiple: false,
        scope: { unionPath: ['media'] },
      },
      {
        path: 'media.image',
        kind: 'link',
        multiple: false,
        scope: { unionPath: ['media'] },
      },
    ])
  })

  it('reports the discriminator branch a field belongs to', () => {
    const props = z.object({
      block: z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('photo'), media: asset() }),
        z.object({ kind: z.literal('page'), media: link() }),
      ]),
    })
    expect(collectReferenceFields(props)).toEqual([
      {
        path: 'block.media',
        kind: 'asset',
        multiple: false,
        scope: {
          discriminatorPath: ['block', 'kind'],
          discriminatorValue: 'photo',
        },
      },
      {
        path: 'block.media',
        kind: 'link',
        multiple: false,
        scope: {
          discriminatorPath: ['block', 'kind'],
          discriminatorValue: 'page',
        },
      },
    ])
  })

  it('ignores an object that merely looks like a stored reference', () => {
    const props = z.object({
      image: z.object({ $asset: z.literal(true), id: z.uuid() }).nullable(),
    })
    expect(collectReferenceFields(props)).toEqual([])
  })
})
