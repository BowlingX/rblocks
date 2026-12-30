import { ASSET_ALT_MAX_LENGTH, createAssetField } from '@rblocks/core/fields'
import { field } from '@rblocks/core/schema'
import { expect, it } from 'vitest'
import * as z from 'zod'

import {
  collectRichTextConstraints,
  type RichTextSchemaConstraint,
} from '#registry/richtext-constraints.js'

import { linkedDoc as linked } from './__fixtures__/pm.js'
import { richTextProblems } from './richtext-check.js'

const AUTO: RichTextSchemaConstraint = { path: 'body', features: 'auto' }

function doc(...content: unknown[]) {
  return { type: 'doc', content }
}

function paragraph(text: string) {
  return { type: 'paragraph', content: [{ type: 'text', text }] }
}

it('accepts an ordinary document against an unrestricted field', () => {
  expect(richTextProblems(doc(paragraph('hello')), AUTO)).toEqual([])
})

it('accepts a doc with no blocks as the empty field', () => {
  // Refusing the empty doc left an agent no way to clear a field.
  for (const constraint of [
    AUTO,
    { path: 'body', features: 'auto', singleBlock: { tag: 'heading' } },
    { path: 'body', features: 'auto', singleBlock: { tag: 'inline' } },
  ] satisfies RichTextSchemaConstraint[]) {
    expect(richTextProblems({ type: 'doc' }, constraint)).toEqual([])
    expect(richTextProblems({ type: 'doc', content: [] }, constraint)).toEqual(
      [],
    )
  }
})

it('reports a null block or mark instead of throwing', () => {
  expect(richTextProblems(doc(null), AUTO)).not.toEqual([])
  expect(
    richTextProblems(
      doc({
        type: 'paragraph',
        content: [{ type: 'text', text: 'a', marks: [null] }],
      }),
      AUTO,
    ),
  ).not.toEqual([])
})

it('still rejects a doc whose blocks do not fit the field', () => {
  expect(richTextProblems(doc({ type: 'nope' }), AUTO).join(' ')).toContain(
    "does not fit this field's schema",
  )
})

it.each([
  { type: 'paragraph' },
  { type: 'paragraph', content: [{ type: 'text', text: 'x' }] },
])('rejects a root that is not a doc: %j', (value) => {
  expect(richTextProblems(value, AUTO).join(' ')).toContain(
    'expects a ProseMirror document',
  )
})

it('rejects a value that is not ProseMirror JSON', () => {
  expect(richTextProblems('just a string', AUTO)).toHaveLength(1)
})

it('rejects a heading level outside 1 to 6', () => {
  const value = doc({
    type: 'heading',
    attrs: { level: 7 },
    content: [{ type: 'text', text: 'x' }],
  })
  expect(richTextProblems(value, AUTO).join(' ')).toContain('out of range')
})

it('rejects a heading level that only coerces to 1 to 6', () => {
  const value = doc({
    type: 'heading',
    attrs: { level: '1 ' },
    content: [{ type: 'text', text: 'x' }],
  })
  expect(richTextProblems(value, AUTO).join(' ')).toContain('out of range')
})

it('accepts a heading that omits the level, which the schema defaults to 1', () => {
  const value = doc({
    type: 'heading',
    content: [{ type: 'text', text: 'x' }],
  })
  expect(richTextProblems(value, AUTO)).toEqual([])
})

it('still rejects an explicit null level, which stores a level-less heading', () => {
  const value = doc({
    type: 'heading',
    attrs: { level: null },
    content: [{ type: 'text', text: 'x' }],
  })
  expect(richTextProblems(value, AUTO).join(' ')).toContain('out of range')
})

it('rejects a code block language that is not a plain identifier', () => {
  const block = (language: string) =>
    doc({
      type: 'codeBlock',
      attrs: { language },
      content: [{ type: 'text', text: 'x' }],
    })
  expect(richTextProblems(block('ts'), AUTO)).toEqual([])
  expect(richTextProblems(block('x fixed inset-0'), AUTO).join(' ')).toContain(
    'not a plain identifier',
  )
})

it('rejects a plain image node, which bypasses the asset library', () => {
  const value = doc({ type: 'image', attrs: { src: 'https://x/y.png' } })
  expect(richTextProblems(value, AUTO).join(' ')).toContain('asset library')
})

it('rejects an asset node in a field that does not enable assets', () => {
  const value = doc({
    type: 'asset',
    attrs: { id: 'a1', kind: 'image' },
  })
  expect(richTextProblems(value, AUTO).join(' ')).toContain(
    'does not enable assets',
  )
})

it('allows an asset node once the field enables assets', () => {
  const constraint: RichTextSchemaConstraint = {
    path: 'body',
    features: 'auto',
    assetKinds: 'any',
  }
  const value = doc({ type: 'asset', attrs: { id: 'a1', kind: 'image' } })
  expect(richTextProblems(value, constraint)).toEqual([])
})

const TABLES: RichTextSchemaConstraint = { ...AUTO, tables: { colors: [] } }

/** One row per entry, one cell per attributes in it. */
function table(...rows: Record<string, unknown>[][]) {
  return {
    type: 'table',
    content: rows.map((cells) => ({
      type: 'tableRow',
      content: cells.map((attrs) => ({
        type: 'tableCell',
        attrs,
        content: [paragraph('a')],
      })),
    })),
  }
}

it('takes a table only where the field enables tables', () => {
  const value = doc(table([{}]))
  expect(richTextProblems(value, TABLES)).toEqual([])
  expect(richTextProblems(value, AUTO).join(' ')).toContain(
    'does not enable tables',
  )
})

it.each([
  ['merged columns', [[{ colspan: 2 }], [{}, {}]]],
  ['merged rows', [[{ rowspan: 2 }, {}], [{}]]],
  [
    'widths on the first row alone',
    [
      [{ colwidth: [120] }, {}],
      [{}, {}],
    ],
  ],
  ['a color', [[{ background: 'var(--brand)' }]]],
])('takes a table with %s', (_label, rows) => {
  expect(richTextProblems(doc(table(...rows)), TABLES)).toEqual([])
})

it.each([
  ['a short row', [[{}, {}], [{}]], 'row 1 is 1 column(s) short'],
  [
    'cells in the way of each other',
    [
      [{}, { rowspan: 2 }],
      [{ colspan: 2 }, {}],
    ],
    'row 1 has a cell where one from a row above reaches in',
  ],
  ['a cell past the end', [[{ rowspan: 3 }]], 'reaches 2 row(s) past'],
  ['no cells', [[]], 'no cells'],
  ['an unknown attribute', [[{ backgroundColor: 'red' }]], 'backgroundColor'],
  ['a color that is none', [[{ background: 'red; top: 0' }]], 'CSS color'],
  ['an endless cell', [[{ colspan: 1e9 }]], 'colspan'],
])('refuses a table with %s', (_label, rows, message) => {
  const value = doc(paragraph('Before'), table(...rows))
  expect(richTextProblems(value, TABLES).join(' ')).toContain(message)
})

it('reports per-placement attributes the renderer would silently drop', () => {
  const assets: RichTextSchemaConstraint = {
    path: 'body',
    features: 'auto',
    assetKinds: 'any',
  }
  const withAttrs = (attrs: Record<string, unknown>) =>
    richTextProblems(
      doc({ type: 'asset', attrs: { id: 'a1', kind: 'image', ...attrs } }),
      assets,
    ).join(' ')

  expect(withAttrs({ priority: 'yes' })).toContain('priority')
  expect(withAttrs({ alt: 42 })).toContain('alt')
  expect(withAttrs({ watermark: 'off' })).toContain('watermark')
  expect(withAttrs({ watermark: false, watermarkPosition: 'se' })).toBe('')
  expect(
    withAttrs({ image: { crop: { x: 5, y: 0, width: 1, height: 1 } } }),
  ).toContain('image')
  expect(withAttrs({ image: { nope: 1 } })).toContain('image')

  expect(withAttrs({ alt: 'x'.repeat(ASSET_ALT_MAX_LENGTH + 1) })).toContain(
    'alt',
  )
  expect(withAttrs({ alt: 'x'.repeat(ASSET_ALT_MAX_LENGTH) })).toBe('')

  expect(withAttrs({ alt: null, priority: null, image: null })).toBe('')
  expect(
    withAttrs({ alt: 'A goat', priority: true, image: { rotate: 90 } }),
  ).toBe('')
})

it('takes `metadata` only for the keys the field declares overridable', () => {
  const typedAsset = createAssetField(
    field.object({ copyright: field.string().optional() }),
  )
  const [overridable] = collectRichTextConstraints(
    z.object({
      body: field.richtext({
        assets: typedAsset.placement({ overridable: ['copyright'] }),
      }),
    }),
  )
  const [plain] = collectRichTextConstraints(
    z.object({ body: field.richtext({ assets: {} }) }),
  )
  const withMetadata = (
    metadata: unknown,
    constraint: RichTextSchemaConstraint,
  ) =>
    richTextProblems(
      doc({ type: 'asset', attrs: { id: 'a1', kind: 'image', metadata } }),
      constraint,
    ).join(' ')

  expect(overridable!.overridable?.keys).toEqual(['copyright'])
  expect(withMetadata({ copyright: 'Someone else' }, overridable!)).toBe('')
  expect(withMetadata({ rating: 3 }, overridable!)).toContain('copyright')
  expect(withMetadata({ copyright: 'x' }, plain!)).toContain('overridable')
  expect(withMetadata(null, plain!)).toBe('')
})

it('rejects several blocks in a single-block field', () => {
  const constraint: RichTextSchemaConstraint = {
    path: 'label',
    features: 'auto',
    singleBlock: { tag: 'paragraph' },
  }
  const problems = richTextProblems(
    doc(paragraph('one'), paragraph('two')),
    constraint,
  )
  expect(problems.join(' ')).toContain("does not fit this field's schema")
})

it('rejects a heading in a field whose features exclude it', () => {
  const constraint: RichTextSchemaConstraint = {
    path: 'body',
    features: ['bold', 'italic'],
  }
  const value = doc({
    type: 'heading',
    attrs: { level: 2 },
    content: [{ type: 'text', text: 'nope' }],
  })
  expect(richTextProblems(value, constraint)).not.toEqual([])
})

it('accepts the full attribute set a stored link mark carries', () => {
  const value = linked({
    kind: 'external',
    document: null,
    asset: null,
    href: 'https://example.dev',
    target: '_self',
    query: null,
    anchor: null,
    download: null,
  })
  expect(richTextProblems(value, AUTO)).toEqual([])
})

it('rejects an external link whose href is not a safe location', () => {
  const problems = richTextProblems(
    linked({ kind: 'external', href: 'javascript:alert(1)' }),
    AUTO,
  )
  expect(problems.join(' ')).toContain('link mark')
})

it('rejects an unknown link kind', () => {
  expect(richTextProblems(linked({ kind: 'page' }), AUTO)).not.toEqual([])
})

it('accepts a stored document marker but not a bare row id', () => {
  const marker = {
    $link: true,
    id: crypto.randomUUID(),
    slugPath: 'about',
  }
  expect(
    richTextProblems(linked({ kind: 'document', document: marker }), AUTO),
  ).toEqual([])
  expect(
    richTextProblems(
      linked({ kind: 'document', document: crypto.randomUUID() }),
      AUTO,
    ),
  ).not.toEqual([])
})

it('accepts an asset link where the field enables assets', () => {
  const constraint: RichTextSchemaConstraint = {
    path: 'body',
    features: 'auto',
    assetKinds: 'any',
  }
  const value = linked({
    kind: 'asset',
    asset: { $asset: true, id: crypto.randomUUID(), kind: 'image' },
  })
  expect(richTextProblems(value, constraint)).toEqual([])
})

it('reports only the features gate for a schema-valid link the field disables', () => {
  const constraint: RichTextSchemaConstraint = {
    path: 'body',
    features: ['bold'],
  }
  const problems = richTextProblems(
    linked({ kind: 'external', href: 'https://example.dev' }),
    constraint,
  )
  expect(problems).toHaveLength(1)
  expect(problems[0]).toContain('does not enable links')
})

it('rejects a per-placement image edit where the field disables it', () => {
  const constraint: RichTextSchemaConstraint = {
    path: 'body',
    features: 'auto',
    assetKinds: 'any',
    imageEdit: false,
  }
  const value = doc({
    type: 'asset',
    attrs: { id: crypto.randomUUID(), image: { smartFocus: true } },
  })
  expect(richTextProblems(value, constraint).join(' ')).toContain(
    'per-placement image edits',
  )
})
