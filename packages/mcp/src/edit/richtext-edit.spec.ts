import { createPageDocument, type SchemaRegistry } from '@rblocks/core/cms'
import { isRichText } from '@rblocks/core/yjs'
import { expect, it } from 'vitest'
import * as Y from 'yjs'
import * as z from 'zod'

import type { ComponentDescriptor } from '#registry/project-schema.js'
import type { RichTextConstraint } from '#registry/richtext-constraints.js'

import type { RuntimeCheckContext } from './check-context.js'
import type { EditOp } from './ops.js'
import type { JsonNode } from './pm-json.js'
import type { ResolvedAsset } from './resolve-assets.js'
import type { ResolvedLink } from './resolve-links.js'

import { linkedParagraph } from './__fixtures__/pm.js'
import { READY_IMAGE } from './__fixtures__/resolutions.js'
import { applyOp } from './apply.js'
import { checkBatch } from './batch-check.js'
import { walkPmJson } from './pm-json.js'

const registry = {
  article: {
    type: 'article',
    props: z.object({
      body: z.object({}).loose().optional(),
      label: z.object({}).loose().optional(),
      plain: z.object({}).loose().optional(),
      media: z.object({}).loose().optional(),
      grid: z.object({}).loose().optional(),
    }),
    externalFields: [],
  },
  list: {
    type: 'list',
    props: z.object({
      items: z.array(z.object({ body: z.object({}).loose() })).optional(),
    }),
    externalFields: [],
  },
} as unknown as SchemaRegistry

const EXAMPLE = {
  type: 'doc',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'Example' }] },
  ],
}

function richTextConstraint(
  path: string,
  extra: Partial<RichTextConstraint> = {},
): RichTextConstraint {
  return { path, features: 'auto', example: EXAMPLE, ...extra }
}

const components: ComponentDescriptor[] = [
  {
    type: 'article',
    propsSchema: {},
    slots: [],
    externalFields: [],
    references: [],
    richText: [
      richTextConstraint('body'),
      richTextConstraint('label', { singleBlock: { tag: 'paragraph' } }),
      richTextConstraint('plain', { features: [] }),
      richTextConstraint('media', { assetKinds: 'any' }),
      richTextConstraint('grid', { tables: { colors: [] } }),
    ],
  },
  {
    type: 'list',
    propsSchema: {},
    slots: [],
    externalFields: [],
    references: [],
    richText: [richTextConstraint('items.*.body')],
  },
]

function paragraph(text: string) {
  return { type: 'paragraph', content: [{ type: 'text', text }] }
}

function paragraphs(...texts: string[]) {
  return { type: 'doc', content: texts.map((text) => paragraph(text)) }
}

function makeDoc() {
  return createPageDocument({ ydoc: new Y.Doc(), registry })
}

function checkCtx(
  assets = new Map<string, ResolvedAsset>(),
  links = new Map<string, ResolvedLink>(),
): RuntimeCheckContext {
  return {
    components,
    schemaRegistry: registry,
    documentTypes: [],
    documentTypeRegistry: {},
    symbols: new Map(),
    assets,
    links,
    items: new Map(),
    lookups: new Map(),
  }
}

function edit(
  node: string,
  edits: Extract<EditOp, { op: 'edit_richtext' }>['edits'],
  path = 'body',
): EditOp {
  return { op: 'edit_richtext', node, path, edits }
}

function prepareAndApply(
  doc: ReturnType<typeof makeDoc>,
  op: EditOp,
  assets?: Map<string, ResolvedAsset>,
  links?: Map<string, ResolvedLink>,
) {
  const prepared = checkBatch(doc, [op], checkCtx(assets, links))
  expect(prepared.problems).toEqual([])
  applyOp(doc, op, 0, {
    symbols: new Map(),
    richtext: prepared.targets,
  })
  return prepared.targets.get(0)!
}

function blockTexts(
  doc: ReturnType<typeof makeDoc>,
  node: string,
  path = 'body',
): string[] {
  const value = doc.getNodeField(node, path)
  if (!isRichText(value)) throw new Error('expected richtext')
  const content = (value.toJSONContent()['content'] ?? []) as JsonNode[]
  return content.map((block) => {
    let text = ''
    walkPmJson(block, (node) => {
      const child = (node as { text?: unknown }).text
      if (node.type === 'text' && typeof child === 'string') text += child
    })
    return text
  })
}

function problemsFor(
  doc: ReturnType<typeof makeDoc>,
  op: EditOp,
  assets?: Map<string, ResolvedAsset>,
  links?: Map<string, ResolvedLink>,
): string[] {
  return checkBatch(doc, [op], checkCtx(assets, links)).problems.map(
    (problem) => problem.message,
  )
}

it('replaces one block and leaves the rest byte-identical', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', {
    body: paragraphs('One', 'Two', 'Three'),
  })
  const target = prepareAndApply(
    doc,
    edit(id, [{ action: 'replace', index: 1, content: paragraph('Zwei') }]),
  )
  expect(blockTexts(doc, id)).toEqual(['One', 'Zwei', 'Three'])
  expect(target.json.content).toHaveLength(3)
  expect(target.changed).toEqual([1])
})

it('replaces one block with several', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', {
    body: paragraphs('One', 'Two'),
  })
  const target = prepareAndApply(
    doc,
    edit(id, [
      {
        action: 'replace',
        index: 0,
        content: [paragraph('A'), paragraph('B')],
      },
    ]),
  )
  expect(blockTexts(doc, id)).toEqual(['A', 'B', 'Two'])
  expect(target.json.content).toHaveLength(3)
  expect(target.changed).toEqual([0, 1])
})

it('applies mixed edits against original indices without shifting', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', {
    body: paragraphs('A', 'B', 'C'),
  })
  const target = prepareAndApply(
    doc,
    edit(id, [
      { action: 'replace', index: 0, content: paragraph('A2') },
      { action: 'delete', index: 2 },
      { action: 'insert_after', index: 1, content: paragraph('B2') },
    ]),
  )
  expect(blockTexts(doc, id)).toEqual(['A2', 'B', 'B2'])
  expect(target.changed).toEqual([0, 2])
})

it('keeps several inserts at one index in edit order', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', { body: paragraphs('A') })
  prepareAndApply(
    doc,
    edit(id, [
      { action: 'insert_before', index: 0, content: paragraph('X') },
      { action: 'insert_before', index: 0, content: paragraph('Y') },
      { action: 'append', content: paragraph('Z') },
    ]),
  )
  expect(blockTexts(doc, id)).toEqual(['X', 'Y', 'A', 'Z'])
})

it('appends to an empty field', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', {})
  const target = prepareAndApply(
    doc,
    edit(id, [{ action: 'append', content: paragraph('First') }]),
  )
  expect(blockTexts(doc, id)).toEqual(['First'])
  expect(target.json.content).toHaveLength(1)
})

it('edits a richtext field inside a list item', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'list', {
    items: [{ body: paragraphs('Alpha', 'Beta') }],
  })
  prepareAndApply(
    doc,
    edit(
      id,
      [{ action: 'replace', index: 1, content: paragraph('Gamma') }],
      'items.0.body',
    ),
  )
  expect(blockTexts(doc, id, 'items.0.body')).toEqual(['Alpha', 'Gamma'])
})

it('refuses an edit inside a list item the node does not hold', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'list', {
    items: [{ body: paragraphs('Alpha') }],
  })
  const op = edit(
    id,
    [{ action: 'append', content: paragraph('x') }],
    'items.1.body',
  )
  expect(problemsFor(doc, op).join(' ')).toContain(
    'sits inside "items.1", which this node does not hold',
  )
})

it('refuses a list index past the end of the list', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'list', {
    items: [{ body: paragraphs('Alpha') }],
  })
  const op = edit(
    id,
    [{ action: 'append', content: paragraph('x') }],
    'items.100000000.body',
  )
  expect(problemsFor(doc, op).join(' ')).toContain('without gaps')
})

it('preserves a concurrent human edit in an unaddressed block', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', {
    body: paragraphs('One', 'Two', 'Three'),
  })
  const fragment = doc.getRichTextFragment(id, 'body')!
  const humanBlock = fragment.get(1) as Y.XmlElement
  ;(humanBlock.get(0) as Y.XmlText).insert(3, ' edited')

  prepareAndApply(
    doc,
    edit(id, [{ action: 'replace', index: 0, content: paragraph('Uno') }]),
  )

  expect(blockTexts(doc, id)).toEqual(['Uno', 'Two edited', 'Three'])
  expect(fragment.get(1)).toBe(humanBlock)
})

it('accepts a matching, prefix and whitespace-normalized expect', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', {
    body: paragraphs('Hello World'),
  })
  for (const expected of ['Hello World', 'Hello', '  Hello   World ']) {
    const prepared = checkBatch(
      doc,
      [
        edit(id, [
          {
            action: 'replace',
            index: 0,
            expect: expected,
            content: paragraph('Hello World'),
          },
        ]),
      ],
      checkCtx(),
    )
    expect(prepared.problems).toEqual([])
  }
})

it('refuses a stale expect and names the current text', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', { body: paragraphs('Current') })
  const [message] = problemsFor(
    doc,
    edit(id, [{ action: 'delete', index: 0, expect: 'Stale' }]),
  )
  expect(message).toContain('"Current"')
  expect(message).toContain('re-read')
})

it('refuses an out-of-range index, naming the block count', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', { body: paragraphs('A', 'B') })
  const [message] = problemsFor(doc, edit(id, [{ action: 'delete', index: 5 }]))
  expect(message).toContain('holds 2 block(s)')
  expect(message).toContain('0-1')
})

it('refuses an indexed edit on an empty field', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', {})
  const [message] = problemsFor(
    doc,
    edit(id, [{ action: 'replace', index: 0, content: paragraph('X') }]),
  )
  expect(message).toContain('only append')
})

it('replaces the single block of a singleBlock field', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', { label: paragraphs('Before') })
  prepareAndApply(
    doc,
    edit(
      id,
      [
        {
          action: 'replace',
          index: 0,
          expect: 'Before',
          content: paragraph('After'),
        },
      ],
      'label',
    ),
  )
  expect(blockTexts(doc, id, 'label')).toEqual(['After'])
})

it('refuses a stale expect on a singleBlock replace', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', { label: paragraphs('Current') })
  const [message] = problemsFor(
    doc,
    edit(
      id,
      [
        {
          action: 'replace',
          index: 0,
          expect: 'Outdated',
          content: paragraph('X'),
        },
      ],
      'label',
    ),
  )
  expect(message).toContain('Current')
})

it('refuses non-replace actions on a singleBlock field', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', { label: paragraphs('One') })
  const [message] = problemsFor(
    doc,
    edit(id, [{ action: 'append', content: paragraph('Two') }], 'label'),
  )
  expect(message).toContain('append')
  expect(message).toContain('replace')
})

it('refuses a singleBlock replace that leaves more than one block', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', { label: paragraphs('One') })
  const [message] = problemsFor(
    doc,
    edit(
      id,
      [
        {
          action: 'replace',
          index: 0,
          content: [paragraph('A'), paragraph('B')],
        },
      ],
      'label',
    ),
  )
  expect(message).toContain('schema')
})

it('guides an empty singleBlock field to set_props', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', {})
  const [message] = problemsFor(
    doc,
    edit(
      id,
      [{ action: 'replace', index: 0, content: paragraph('X') }],
      'label',
    ),
  )
  expect(message).toContain('set_props')
  expect(message).toContain('example')
})

it('refuses a path that is not a richtext prop, naming the declared ones', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', {})
  const [message] = problemsFor(
    doc,
    edit(id, [{ action: 'append', content: paragraph('X') }], 'nope'),
  )
  expect(message).toContain('not a richtext prop')
  expect(message).toContain('body')
})

it('validates the assembled doc against the field schema', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', { plain: paragraphs('Text') })
  const [message] = problemsFor(
    doc,
    edit(
      id,
      [
        {
          action: 'append',
          content: {
            type: 'heading',
            attrs: { level: 2 },
            content: [{ type: 'text', text: 'Nope' }],
          },
        },
      ],
      'plain',
    ),
  )
  expect(message).toContain("does not fit this field's schema")
})

it('lets an edit delete the last block, leaving the field empty', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', { body: paragraphs('Only') })

  prepareAndApply(doc, edit(id, [{ action: 'delete', index: 0 }]))
  expect(blockTexts(doc, id)).toEqual([])
})

it('resolves the snapshot of an inserted asset block', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', { media: paragraphs('Intro') })
  const op = edit(
    id,
    [
      {
        action: 'append',
        content: { type: 'asset', attrs: { id: READY_IMAGE.id } },
      },
    ],
    'media',
  )
  const target = prepareAndApply(
    doc,
    op,
    new Map([[READY_IMAGE.id, READY_IMAGE]]),
  )
  const inserted = target.json.content[1] as { attrs: unknown }
  expect(inserted.attrs).toMatchObject({
    id: READY_IMAGE.id,
    kind: 'image',
  })
})

it('refuses an asset id that is not in the library', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', { media: paragraphs('Intro') })
  const [message] = problemsFor(
    doc,
    edit(
      id,
      [{ action: 'append', content: { type: 'asset', attrs: { id: 'x' } } }],
      'media',
    ),
  )
  expect(message).toContain('not in the library')
})

it('does not re-resolve pre-existing asset blocks', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', {
    media: {
      type: 'doc',
      content: [
        {
          type: 'asset',
          attrs: { id: READY_IMAGE.id, kind: 'image' },
        },
        paragraph('Caption'),
      ],
    },
  })
  const prepared = checkBatch(
    doc,
    [
      edit(
        id,
        [{ action: 'replace', index: 1, content: paragraph('New caption') }],
        'media',
      ),
    ],
    checkCtx(),
  )
  expect(prepared.problems).toEqual([])
})

it('refuses asset content in a field without assets', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', { body: paragraphs('Text') })
  const [message] = problemsFor(
    doc,
    edit(id, [
      { action: 'append', content: { type: 'asset', attrs: { id: 'x' } } },
    ]),
  )
  expect(message).toContain('does not enable assets')
})

it('resolves a document link in an appended block', () => {
  const rowId = crypto.randomUUID()
  const target = { documentId: crypto.randomUUID(), slugPath: 'about' }
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', { body: paragraphs('Text') })
  const op = edit(id, [
    {
      action: 'append',
      content: linkedParagraph({ kind: 'document', document: rowId }),
    },
  ])

  const prepared = prepareAndApply(
    doc,
    op,
    undefined,
    new Map([[rowId, target]]),
  )
  expect(JSON.stringify(prepared)).toContain(
    JSON.stringify({
      $link: true,
      id: target.documentId,
      slugPath: target.slugPath,
    }),
  )
})

it('refuses a document link naming a row with no page', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', { body: paragraphs('Text') })
  const [message] = problemsFor(
    doc,
    edit(id, [
      {
        action: 'append',
        content: linkedParagraph({
          kind: 'document',
          document: crypto.randomUUID(),
        }),
      },
    ]),
  )
  expect(message).toContain('no page for row')
})

it('refuses a link mark in a field whose features exclude links', () => {
  const doc = makeDoc()
  const id = doc.addNode('root', 'article', { plain: paragraphs('Text') })
  const [message] = problemsFor(
    doc,
    edit(
      id,
      [
        {
          action: 'append',
          content: linkedParagraph({
            kind: 'external',
            href: 'https://example.dev',
          }),
        },
      ],
      'plain',
    ),
  )
  expect(message).toContain('does not enable links')
})

it('reports unknown nodes through the shared guard', () => {
  const doc = makeDoc()
  const [message] = problemsFor(
    doc,
    edit('missing', [{ action: 'append', content: paragraph('X') }]),
  )
  expect(message).toContain('No node "missing"')
})

it('writes a table read from the document back with a change', () => {
  const doc = makeDoc()
  const cell = (text: string, attrs = {}) => ({
    type: 'tableCell',
    attrs,
    content: [paragraph(text)],
  })
  const row = (...content: unknown[]) => ({ type: 'tableRow', content })
  const table = {
    type: 'table',
    content: [
      row(cell('Name', { colwidth: [120] }), cell('Price')),
      row(cell('Both', { colspan: 2, background: 'var(--brand)' })),
    ],
  }
  const id = doc.addNode('root', 'article', { grid: paragraphs('Before') })
  prepareAndApply(doc, edit(id, [{ action: 'append', content: table }], 'grid'))

  const value = doc.getNodeField(id, 'grid')
  if (!isRichText(value)) throw new Error('expected richtext')
  const stored = value.toJSONContent()
  const read = (stored['content'] as (typeof table)[])[1]!
  prepareAndApply(
    doc,
    edit(
      id,
      [
        {
          action: 'replace',
          index: 1,
          expect: 'Name Price',
          content: {
            ...read,
            content: [...read.content, row(cell('A'), cell('B'))],
          },
        },
      ],
      'grid',
    ),
  )
  expect(blockTexts(doc, id, 'grid')).toEqual(['Before', 'NamePriceBothAB'])
})
