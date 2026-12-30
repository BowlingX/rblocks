import { field } from '@rblocks/core/schema'
import { expect, it } from 'vitest'
import * as z from 'zod'

import {
  PAGE_ROW,
  PAGE_TARGET,
  READY_IMAGE,
} from '#edit/__fixtures__/resolutions.js'
import { resolvedRichTextProblems } from '#edit/bag-checks.js'
import { walkRichText } from '#edit/pm-json.js'

import type { RichTextConstraint } from './richtext-constraints.js'

import { collectRichTextConstraints } from './richtext-constraints.js'

function richtext(meta: Record<string, unknown>) {
  return field.richtext(meta as never)
}

it('collectRichTextConstraints: reports nothing for a schema without richtext fields', () => {
  const props = z.object({ title: z.string(), count: z.number() })
  expect(collectRichTextConstraints(props)).toEqual([])
})

it('collectRichTextConstraints: defaults an unrestricted field to auto', () => {
  const props = z.object({ body: richtext({}) })
  expect(collectRichTextConstraints(props)).toMatchObject([
    { path: 'body', features: 'auto' },
  ])
})

it('collectRichTextConstraints: surfaces the feature list, singleBlock and asset kinds', () => {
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

it('collectRichTextConstraints: reports any when assets are enabled without an accept list', () => {
  const props = z.object({ body: richtext({ assets: {} }) })
  expect(collectRichTextConstraints(props)[0]?.assetKinds).toBe('any')
})

it('collectRichTextConstraints: omits assetKinds entirely when the field declares no assets', () => {
  const props = z.object({ body: richtext({}) })
  expect(collectRichTextConstraints(props)[0]).not.toHaveProperty('assetKinds')
})

it('collectRichTextConstraints: reports tables where the field takes them', () => {
  const [body, branded, plain, label] = collectRichTextConstraints(
    z.object({
      body: richtext({ tables: {} }),
      branded: richtext({
        tables: {
          colors: [
            { label: 'Brand', value: 'var(--brand)', swatch: '#123456' },
          ],
        },
      }),
      plain: richtext({}),
      label: richtext({ tables: {}, singleBlock: { tag: 'paragraph' } }),
    }),
  )
  expect(body?.tables?.colors).toContainEqual({
    label: 'Green',
    value: 'rgb(52 199 89 / 0.18)',
  })
  expect(branded?.tables).toEqual({
    colors: [{ label: 'Brand', value: 'var(--brand)' }],
  })
  expect(JSON.stringify(branded?.example)).toContain('var(--brand)')
  expect(plain).not.toHaveProperty('tables')
  expect(label).not.toHaveProperty('tables')
})

it('collectRichTextConstraints: offers the asset link kind only where the field enables assets', () => {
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

it('collectRichTextConstraints: omits linkKinds entirely when the field disables links', () => {
  const props = z.object({ body: richtext({ features: ['bold'] }) })
  expect(collectRichTextConstraints(props)[0]).not.toHaveProperty('linkKinds')
})

it('collectRichTextConstraints: reports imageEdit only when the field turns it off', () => {
  const off = z.object({ body: richtext({ assets: { imageEdit: false } }) })
  const on = z.object({ body: richtext({ assets: {} }) })
  expect(collectRichTextConstraints(off)[0]?.imageEdit).toBe(false)
  expect(collectRichTextConstraints(on)[0]).not.toHaveProperty('imageEdit')
})

it('collectRichTextConstraints: walks into nested objects and reports dotted paths', () => {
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

it('collectRichTextConstraints: sees through optional and default wrappers', () => {
  const props = z.object({ body: richtext({}).optional() })
  expect(collectRichTextConstraints(props)).toHaveLength(1)
})

it('collectRichTextConstraints: walks into arrays and marks the index with a wildcard', () => {
  const props = z.object({
    items: z.array(z.object({ body: richtext({ features: ['bold'] }) })),
  })
  expect(collectRichTextConstraints(props)).toMatchObject([
    { path: 'items.*.body', features: ['bold'] },
  ])
})

it('collectRichTextConstraints: walks into an array of richtext directly', () => {
  const props = z.object({ lines: z.array(richtext({})) })
  expect(collectRichTextConstraints(props)[0]?.path).toBe('lines.*')
})

it('collectRichTextConstraints: walks into every option of a discriminated union', () => {
  // Which option applies is unknown until the value exists, so each contributes a constraint at its own path.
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

it('collectRichTextConstraints: walks into a plain union', () => {
  const props = z.object({
    body: z.union([z.string(), richtext({ features: [] })]),
  })
  expect(collectRichTextConstraints(props)).toMatchObject([
    { path: 'body', features: [] },
  ])
})

it('collectRichTextConstraints: reports the heading levels a heading field accepts', () => {
  const props = z.object({
    title: richtext({ singleBlock: { tag: 'heading' } }),
  })
  expect(collectRichTextConstraints(props)[0]?.headingLevels).toEqual([
    1, 2, 3, 4, 5, 6,
  ])
})

it.each([['inline'], ['paragraph']])(
  'collectRichTextConstraints: omits heading levels for a %s field, which cannot hold one',
  (tag) => {
    const props = z.object({
      label: richtext({ singleBlock: { tag } }),
    })
    expect(collectRichTextConstraints(props)[0]).not.toHaveProperty(
      'headingLevels',
    )
  },
)

it('collectRichTextConstraints: reports heading levels for a multi-block field that enables headings', () => {
  const props = z.object({ body: richtext({}) })
  expect(collectRichTextConstraints(props)[0]?.headingLevels).toEqual([
    1, 2, 3, 4, 5, 6,
  ])
})

it('collectRichTextConstraints: omits heading levels when the feature list excludes headings', () => {
  const props = z.object({ body: richtext({ features: ['bold'] }) })
  expect(collectRichTextConstraints(props)[0]).not.toHaveProperty(
    'headingLevels',
  )
})

it('collectRichTextConstraints: names inlineSpan in the example for an inline field', () => {
  const props = z.object({
    label: richtext({ singleBlock: { tag: 'inline' } }),
  })
  expect(collectRichTextConstraints(props)[0]?.example).toMatchObject({
    type: 'doc',
    content: [{ type: 'inlineSpan' }],
  })
})

it('collectRichTextConstraints: carries a level in the example for a heading field', () => {
  const props = z.object({
    title: richtext({ singleBlock: { tag: 'heading' } }),
  })
  expect(collectRichTextConstraints(props)[0]?.example).toMatchObject({
    content: [{ type: 'heading', attrs: { level: 1 } }],
  })
})

it('collectRichTextConstraints: shows an asset block in the example when the field accepts assets', () => {
  const props = z.object({ body: richtext({ assets: {} }) })
  expect(collectRichTextConstraints(props)[0]?.example).toMatchObject({
    type: 'doc',
    content: [
      { type: 'paragraph' },
      { type: 'asset', attrs: { id: expect.any(String) } },
    ],
  })
})

it('collectRichTextConstraints: leaves the example asset-free when the field declares no assets', () => {
  const props = z.object({ body: richtext({}) })
  expect(collectRichTextConstraints(props)[0]?.example).toMatchObject({
    content: [{ type: 'paragraph' }],
  })
})

it('collectRichTextConstraints: omits the asset block from a singleBlock example, which holds one block', () => {
  const props = z.object({
    caption: richtext({ singleBlock: { tag: 'paragraph' }, assets: {} }),
  })
  expect(collectRichTextConstraints(props)[0]?.example).toMatchObject({
    content: [{ type: 'paragraph' }],
  })
})

it('collectRichTextConstraints: terminates on a self-referencing schema', () => {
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

/** What a caller does with the example: swap the placeholders for real ids, then the write path resolves and validates. */
function exampleProblems(constraint: RichTextConstraint) {
  const example: unknown = JSON.parse(
    JSON.stringify(constraint.example)
      .replaceAll(/<assetId[^>]*>/gu, READY_IMAGE.id)
      .replaceAll(/<rowId[^>]*>/gu, PAGE_ROW),
  )
  return resolvedRichTextProblems([example], example, constraint, {
    links: new Map([[PAGE_ROW, PAGE_TARGET]]),
    assets: new Map([[READY_IMAGE.id, READY_IMAGE]]),
  })
}

function linkKindsIn(example: unknown) {
  const kinds: string[] = []
  walkRichText(example, (node) => {
    if (node.type === 'link') kinds.push(String(node.attrs?.['kind']))
  })
  return kinds
}

// The example is the shape a caller is told to copy, so one the write check rejects fails every batch.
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
  ['tables enabled', { tables: {} }],
  ['tables without colors', { tables: { colors: [] } }],
  [
    'single paragraph with assets',
    {
      singleBlock: { tag: 'paragraph' },
      assets: {},
    },
  ],
])(
  'advertised examples: the %s example passes the write-time check',
  (_label, meta) => {
    const props = z.object({ body: richtext(meta) })
    const constraint = collectRichTextConstraints(props)[0]
    expect(constraint).toBeDefined()
    expect(exampleProblems(constraint!)).toEqual([])
  },
)

it.each([
  ['with assets', { assets: {} }],
  ['without assets', {}],
])(
  'advertised examples: shows one link of every kind the field accepts, %s',
  (_label, meta) => {
    const constraint = collectRichTextConstraints(
      z.object({ body: richtext(meta) }),
    )[0]!
    expect(linkKindsIn(constraint.example)).toEqual(constraint.linkKinds)
  },
)
