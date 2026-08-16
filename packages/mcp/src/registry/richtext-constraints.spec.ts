import { registerCmsMeta } from '@rblocks/core/schema/meta'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { richTextProblems } from '../edit/richtext-check.js'
import { collectRichTextConstraints } from './richtext-constraints.js'

function richtext(meta: Record<string, unknown>) {
  return registerCmsMeta(z.object({}).loose(), {
    widget: 'richtext',
    ...meta,
  } as never) as unknown as z.ZodType
}

describe('collectRichTextConstraints', () => {
  it('reports nothing for a schema without richtext fields', () => {
    const props = z.object({ title: z.string(), count: z.number() })
    expect(collectRichTextConstraints(props)).toEqual([])
  })

  it('defaults an unrestricted field to auto', () => {
    const props = z.object({ body: richtext({}) })
    expect(collectRichTextConstraints(props)).toMatchObject([
      { path: 'body', features: 'auto' },
    ])
  })

  it('surfaces the feature list, singleBlock and asset kinds', () => {
    const props = z.object({
      label: richtext({
        features: ['bold', 'italic'],
        singleBlock: { tag: 'inline' },
        assets: { accept: ['image'] },
      }),
    })
    expect(collectRichTextConstraints(props)).toMatchObject([
      {
        path: 'label',
        features: ['bold', 'italic'],
        singleBlock: { tag: 'inline' },
        assetKinds: ['image'],
      },
    ])
  })

  it('reports any when assets are enabled without an accept list', () => {
    const props = z.object({ body: richtext({ assets: {} }) })
    expect(collectRichTextConstraints(props)[0]?.assetKinds).toBe('any')
  })

  it('omits assetKinds entirely when the field declares no assets', () => {
    const props = z.object({ body: richtext({}) })
    expect(collectRichTextConstraints(props)[0]).not.toHaveProperty(
      'assetKinds',
    )
  })

  it('offers the asset link kind only where the field enables assets', () => {
    const withAssets = z.object({ body: richtext({ assets: {} }) })
    const without = z.object({ body: richtext({}) })
    expect(collectRichTextConstraints(withAssets)[0]?.linkKinds).toEqual([
      'document',
      'external',
      'asset',
    ])
    expect(collectRichTextConstraints(without)[0]?.linkKinds).toEqual([
      'document',
      'external',
    ])
  })

  it('omits linkKinds entirely when the field disables links', () => {
    const props = z.object({ body: richtext({ features: ['bold'] }) })
    expect(collectRichTextConstraints(props)[0]).not.toHaveProperty('linkKinds')
  })

  it('reports imageEdit only when the field turns it off', () => {
    const off = z.object({ body: richtext({ assets: { imageEdit: false } }) })
    const on = z.object({ body: richtext({ assets: {} }) })
    expect(collectRichTextConstraints(off)[0]?.imageEdit).toBe(false)
    expect(collectRichTextConstraints(on)[0]).not.toHaveProperty('imageEdit')
  })

  it('walks into nested objects and reports dotted paths', () => {
    const props = z.object({
      hero: z.object({
        headline: richtext({ singleBlock: { tag: 'heading' } }),
        nested: z.object({ caption: richtext({}) }),
      }),
    })
    expect(
      collectRichTextConstraints(props)
        .map((entry) => entry.path)
        .toSorted(),
    ).toEqual(['hero.headline', 'hero.nested.caption'])
  })

  it('sees through optional and default wrappers', () => {
    const props = z.object({ body: richtext({}).optional() })
    expect(collectRichTextConstraints(props)).toHaveLength(1)
  })

  it('walks into arrays and marks the index with a wildcard', () => {
    // Without this, richtext inside a repeater collects no constraint and
    // reaches storage with neither a schema check nor asset resolution.
    const props = z.object({
      items: z.array(z.object({ body: richtext({ features: ['bold'] }) })),
    })
    expect(collectRichTextConstraints(props)).toMatchObject([
      { path: 'items.*.body', features: ['bold'] },
    ])
  })

  it('walks into an array of richtext directly', () => {
    const props = z.object({ lines: z.array(richtext({})) })
    expect(collectRichTextConstraints(props)[0]?.path).toBe('lines.*')
  })

  it('walks into every option of a discriminated union', () => {
    // Only one option applies to a stored value, but which one is unknown until
    // the value exists — so each contributes a constraint at its own path.
    const props = z.object({
      block: z.discriminatedUnion('kind', [
        z.object({
          kind: z.literal('text'),
          body: richtext({ features: ['bold'] }),
        }),
        z.object({ kind: z.literal('image'), caption: richtext({}) }),
      ]),
    })
    expect(collectRichTextConstraints(props)).toMatchObject([
      { path: 'block.body', features: ['bold'] },
      { path: 'block.caption', features: 'auto' },
    ])
  })

  it('walks into a plain union', () => {
    const props = z.object({
      body: z.union([z.string(), richtext({ features: [] })]),
    })
    expect(collectRichTextConstraints(props)).toMatchObject([
      { path: 'body', features: [] },
    ])
  })

  it('reports the heading levels a heading field accepts', () => {
    const props = z.object({
      title: richtext({ singleBlock: { tag: 'heading' } }),
    })
    expect(collectRichTextConstraints(props)[0]?.headingLevels).toEqual([
      1, 2, 3, 4, 5, 6,
    ])
  })

  it.each([['inline'], ['paragraph']])(
    'omits heading levels for a %s field, which cannot hold one',
    (tag) => {
      const props = z.object({
        label: richtext({ singleBlock: { tag } }),
      })
      expect(collectRichTextConstraints(props)[0]).not.toHaveProperty(
        'headingLevels',
      )
    },
  )

  it('reports heading levels for a multi-block field that enables headings', () => {
    const props = z.object({ body: richtext({}) })
    expect(collectRichTextConstraints(props)[0]?.headingLevels).toEqual([
      1, 2, 3, 4, 5, 6,
    ])
  })

  it('omits heading levels when the feature list excludes headings', () => {
    const props = z.object({ body: richtext({ features: ['bold'] }) })
    expect(collectRichTextConstraints(props)[0]).not.toHaveProperty(
      'headingLevels',
    )
  })

  it('names inlineSpan in the example for an inline field', () => {
    // The node name does not follow the tag name, and this example is the only
    // place a caller learns that.
    const props = z.object({
      label: richtext({ singleBlock: { tag: 'inline' } }),
    })
    expect(collectRichTextConstraints(props)[0]?.example).toMatchObject({
      type: 'doc',
      content: [{ type: 'inlineSpan' }],
    })
  })

  it('carries a level in the example for a heading field', () => {
    const props = z.object({
      title: richtext({ singleBlock: { tag: 'heading' } }),
    })
    expect(collectRichTextConstraints(props)[0]?.example).toMatchObject({
      content: [{ type: 'heading', attrs: { level: 1 } }],
    })
  })

  it('shows an asset block in the example when the field accepts assets', () => {
    const props = z.object({ body: richtext({ assets: {} }) })
    expect(collectRichTextConstraints(props)[0]?.example).toMatchObject({
      type: 'doc',
      content: [
        { type: 'paragraph' },
        { type: 'asset', attrs: { id: expect.any(String) } },
      ],
    })
  })

  it('leaves the example asset-free when the field declares no assets', () => {
    const props = z.object({ body: richtext({}) })
    expect(collectRichTextConstraints(props)[0]?.example).toMatchObject({
      content: [{ type: 'paragraph' }],
    })
  })

  it('omits the asset block from a singleBlock example, which holds one block', () => {
    const props = z.object({
      caption: richtext({ singleBlock: { tag: 'paragraph' }, assets: {} }),
    })
    expect(collectRichTextConstraints(props)[0]?.example).toMatchObject({
      content: [{ type: 'paragraph' }],
    })
  })

  it('terminates on a self-referencing schema', () => {
    const node: z.ZodType = z.object({
      body: richtext({}),
      child: z.lazy(() => node).optional(),
    })
    expect(
      collectRichTextConstraints(z.object({ tree: node })).map(
        (entry) => entry.path,
      ),
    ).toEqual(['tree.body'])
  })
})

describe('advertised examples', () => {
  // An example that the write check rejects is worse than none: it is the shape
  // a caller is told to copy, so it would fail every batch built from it.
  it.each([
    ['inline', { singleBlock: { tag: 'inline' } }],
    ['paragraph', { singleBlock: { tag: 'paragraph' } }],
    ['heading', { singleBlock: { tag: 'heading' } }],
    ['unrestricted', {}],
    ['features disabled', { features: [] }],
    ['links disabled', { features: ['bold'] }],
    ['image edit disabled', { assets: { imageEdit: false } }],
    ['assets enabled', { assets: {} }],
    ['assets restricted to images', { assets: { accept: ['image'] } }],
    [
      'single paragraph with assets',
      {
        singleBlock: { tag: 'paragraph' },
        assets: {},
      },
    ],
  ])('the %s example passes the write-time check', (_label, meta) => {
    const props = z.object({ body: richtext(meta) })
    const constraint = collectRichTextConstraints(props)[0]
    expect(constraint).toBeDefined()
    expect(richTextProblems(constraint?.example, constraint!)).toEqual([])
  })
})
