import { describe, expect, it } from 'vitest'

import type { EditOp } from './ops.js'

import { linkedDoc } from './__fixtures__/pm.js'
import {
  PAGE_ROW,
  PAGE_TARGET,
  READY_IMAGE,
  READY_IMAGE_MARKER,
  UNKNOWN_ID,
} from './__fixtures__/resolutions.js'
import {
  check,
  checkContext,
  makeDoc,
} from './__fixtures__/runtime-check-doc.js'
import { checkBatch } from './batch-check.js'

it.each<[string, EditOp]>([
  ['metadata', { op: 'set_document_meta', patch: { summary: 'plain' } }],
  [
    'creation props',
    {
      op: 'add_component',
      parent: 'root',
      type: 'list',
      props: { items: [{ body: 'plain' }] },
    },
  ],
])('reports rich text that is no document once, in %s', (_, op) => {
  const problems = check(makeDoc('page'), op)
  expect(problems).toHaveLength(1)
  expect(problems[0]?.message).toContain('expects a ProseMirror document')
})

it('allows adding at the document root', () => {
  const doc = makeDoc()
  expect(
    check(doc, { op: 'add_component', parent: 'root', type: 'hero' }),
  ).toEqual([])
})

it('allows an accepted type at a restricted root', () => {
  const doc = makeDoc('restrictedPage')
  expect(
    check(doc, { op: 'add_component', parent: 'root', type: 'slider' }),
  ).toEqual([])
})

it('rejects a type the document root does not accept', () => {
  const doc = makeDoc('restrictedPage')
  const problems = check(doc, {
    op: 'add_component',
    parent: 'root',
    type: 'hero',
  })
  expect(problems[0]?.message).toContain('not an allowed root child')
})

it('rejects a symbol ref at a root that does not list $symbol-ref', () => {
  const doc = makeDoc('restrictedPage')
  const problems = checkBatch(
    doc,
    [{ op: 'add_symbol_ref', parent: 'root', symbol: 'row-1' }],
    checkContext({
      symbols: new Map([[0, 'doc-1']]),
      assets: new Map(),
      links: new Map(),
    }),
  ).problems
  expect(problems[0]?.message).toContain(
    'does not accept symbol references at its root',
  )
})

it('rejects moving a disallowed type next to a top-level node', () => {
  const doc = makeDoc('restrictedPage')
  const slider = doc.addNode('root', 'slider')
  const hero = doc.addNode(`${slider}:slides`, 'hero')
  const problems = check(doc, {
    op: 'move',
    node: hero,
    target: slider,
    position: 'after',
  })
  expect(problems[0]?.message).toContain('not an allowed root child')
})

it('allows an accepted type into a real slot', () => {
  const doc = makeDoc()
  const slider = doc.addNode('root', 'slider')
  expect(
    check(doc, {
      op: 'add_component',
      parent: `${slider}:slides`,
      type: 'hero',
    }),
  ).toEqual([])
})

it('rejects a type the slot does not accept', () => {
  const doc = makeDoc()
  const slider = doc.addNode('root', 'slider')
  const problems = check(doc, {
    op: 'add_component',
    parent: `${slider}:slides`,
    type: 'slider',
  })
  expect(problems[0]?.message).toContain('not an allowed child')
})

it('distinguishes a missing slot from a disallowed type', () => {
  const doc = makeDoc()
  const slider = doc.addNode('root', 'slider')
  const problems = check(doc, {
    op: 'add_component',
    parent: `${slider}:nope`,
    type: 'hero',
  })
  expect(problems[0]?.message).toContain('is not a slot in this document')
})

it('leaves a ref parent to the static checks', () => {
  const doc = makeDoc()
  expect(
    check(doc, { op: 'add_component', parent: '@s:slides', type: 'hero' }),
  ).toEqual([])
  expect(
    checkBatch(
      doc,
      [{ op: 'add_symbol_ref', parent: '@s:slides', symbol: 'row-1' }],
      checkContext({
        symbols: new Map([[0, 'doc-1']]),
        assets: new Map(),
        links: new Map(),
      }),
    ).problems,
  ).toEqual([])
})

it('rejects ops against a node that does not exist', () => {
  const doc = makeDoc()
  expect(check(doc, { op: 'delete', node: 'missing' })[0]?.message).toContain(
    'No node "missing"',
  )
})

it('refuses invalid creation props before the transaction, not inside it', () => {
  const doc = makeDoc()
  const problems = check(doc, {
    op: 'add_component',
    parent: 'root',
    type: 'hero',
    props: { title: 42 },
  })
  expect(problems[0]?.message).toContain('"title": ')
})

it('accepts valid creation props', () => {
  const doc = makeDoc()
  expect(
    check(doc, {
      op: 'add_component',
      parent: 'root',
      type: 'hero',
      props: { title: 'ok' },
    }),
  ).toEqual([])
})

it('refuses a creation prop the component does not declare', () => {
  const doc = makeDoc()
  const problems = check(doc, {
    op: 'add_component',
    parent: 'root',
    type: 'hero',
    props: { titel: 'typo' },
  })
  expect(problems[0]?.message).toContain('is not a prop of "hero"')
})

it('reports a dot path among creation props exactly once', () => {
  const doc = makeDoc()
  const problems = check(doc, {
    op: 'add_component',
    parent: 'root',
    type: 'hero',
    props: { 'title.text': 'nested' },
  })
  expect(problems).toHaveLength(1)
})

it('refuses a dot path among creation props', () => {
  const doc = makeDoc()
  const problems = check(doc, {
    op: 'add_component',
    parent: 'root',
    type: 'hero',
    props: { 'title.text': 'nested' },
  })
  expect(problems[0]?.message).toContain('creation props take whole values')
})

describe('set_document_meta', () => {
  function checkMeta(patch: Record<string, unknown>) {
    return check(makeDoc('page'), { op: 'set_document_meta', patch })
  }

  it('patches metadata the document already holds', () => {
    const doc = makeDoc('event')
    doc.getMetaFieldsProxy()['from'] = 1
    expect(check(doc, { op: 'set_document_meta', patch: { to: 5 } })).toEqual(
      [],
    )
  })

  it('runs the refinements of the document type', () => {
    const found = check(makeDoc('event'), {
      op: 'set_document_meta',
      patch: { from: 10, to: 5 },
    })
    expect(found[0]?.message).toContain('from exceeds to')
  })

  it('builds an asset reference in metadata from a bare id', () => {
    const patch = { ogImageUrl: READY_IMAGE.id }
    expect(checkMeta(patch)).toEqual([])
    expect(patch.ogImageUrl).toEqual(READY_IMAGE_MARKER)
  })

  it('names a write inside an asset reference once', () => {
    const found = checkMeta({ 'ogImageUrl.id': READY_IMAGE.id })
    expect(found.map((problem) => problem.message)).toEqual([
      expect.stringContaining('"ogImageUrl.id" addresses a field inside'),
    ])
  })

  it('builds a page link in metadata from a tree row id', () => {
    const patch = { related: PAGE_ROW }
    expect(checkMeta(patch)).toEqual([])
    expect(patch.related).toEqual({
      $link: true,
      id: PAGE_TARGET.documentId,
      slugPath: PAGE_TARGET.slugPath,
    })
  })

  it('reports only that an id resolves to nothing', () => {
    const found = checkMeta({
      ogImageUrl: UNKNOWN_ID,
    })
    expect(found).toHaveLength(1)
    expect(found[0]?.message).toContain('is not in the library')
  })

  it('reports what else is wrong beside an id that resolves to nothing', () => {
    const found = checkMeta({ ogImageUrl: UNKNOWN_ID, ogTitel: 'typo' })
    expect(found.map((problem) => problem.message)).toEqual([
      expect.stringContaining('is not in the library'),
      expect.stringContaining('"ogTitel" is not a metadata field'),
    ])
  })

  it('resolves references inside metadata richtext', () => {
    const attrs: Record<string, unknown> = {
      kind: 'document',
      document: PAGE_ROW,
    }
    expect(checkMeta({ summary: linkedDoc(attrs) })).toEqual([])
    expect(attrs['document']).toEqual({
      $link: true,
      id: PAGE_TARGET.documentId,
      slugPath: PAGE_TARGET.slugPath,
    })
  })

  it('checks metadata richtext against the field schema', () => {
    const summary = {
      type: 'doc',
      content: [{ type: 'image', attrs: { src: 'https://x/y.png' } }],
    }
    expect(checkMeta({ summary })[0]?.message).toContain('plain `image` nodes')
  })
})

describe('undeclared keys nested inside a declared value', () => {
  it('refuses one in a set_props patch, naming the nested path', () => {
    const doc = makeDoc()
    const node = doc.addNode('root', 'card', {})
    const problems = check(doc, {
      op: 'set_props',
      node,
      patch: { seo: { title: 'ok', tilte: 'typo' } },
    })
    expect(problems[0]?.message).toContain(
      '"seo.tilte" is not a prop of "card"',
    )
  })

  it('refuses one among creation props', () => {
    const doc = makeDoc()
    const problems = check(doc, {
      op: 'add_component',
      parent: 'root',
      type: 'card',
      props: { seo: { tilte: 'typo' } },
    })
    expect(problems[0]?.message).toContain(
      '"seo.tilte" is not a prop of "card"',
    )
  })

  it('refuses one in a set_document_meta patch', () => {
    const doc = makeDoc('page')
    const problems = check(doc, {
      op: 'set_document_meta',
      patch: { seo: { tilte: 'typo' } },
    })
    expect(problems[0]?.message).toContain(
      '"seo.tilte" is not a metadata field',
    )
  })

  // A schema that accepts arbitrary keys keeps them, so there is nothing to report.
  it('allows any key under a field typed as a record', () => {
    const doc = makeDoc()
    const node = doc.addNode('root', 'card', {})
    expect(
      check(doc, {
        op: 'set_props',
        node,
        patch: { bag: { anything: 1, nested: { deep: true } } },
      }),
    ).toEqual([])
  })
})
