import { expect, it } from 'vitest'

import { linkedDoc } from './__fixtures__/pm.js'
import {
  PAGE_ROW,
  PAGE_TARGET,
  READY_IMAGE,
  UNKNOWN_ID,
} from './__fixtures__/resolutions.js'
import { check, makeDoc } from './__fixtures__/runtime-check-doc.js'

it('rejects a path the component does not declare', () => {
  const doc = makeDoc()
  const hero = doc.addNode('root', 'hero')
  const problems = check(doc, {
    op: 'set_props',
    node: hero,
    patch: { titel: 'typo' },
  })
  expect(problems[0]?.message).toContain('is not a prop of "hero"')
})

it('refuses a path through constructor.prototype without polluting Object.prototype', () => {
  const doc = makeDoc()
  const hero = doc.addNode('root', 'hero')
  const problems = check(doc, {
    op: 'set_props',
    node: hero,
    patch: { 'constructor.prototype.polluted': 'yes' },
  })
  expect(problems).not.toEqual([])
  expect(Object.prototype).not.toHaveProperty('polluted')
})

it('refuses a list index that would leave a gap', () => {
  const doc = makeDoc()
  const list = doc.addNode('root', 'list', { items: [{ body: {} }] })
  const problems = check(doc, {
    op: 'set_props',
    node: list,
    patch: { 'items.5.body': {} },
  })
  expect(problems[0]?.message).toContain('without gaps')
})

it('counts list items an earlier op in the batch appends', () => {
  const doc = makeDoc()
  const list = doc.addNode('root', 'list', { items: [{ body: {} }] })
  expect(
    check(
      doc,
      { op: 'set_props', node: list, patch: { 'items.1.body': {} } },
      { op: 'set_props', node: list, patch: { 'items.2.body': {} } },
    ),
  ).toEqual([])
})

it('rejects a value of the wrong type', () => {
  const doc = makeDoc()
  const hero = doc.addNode('root', 'hero')
  const problems = check(doc, {
    op: 'set_props',
    node: hero,
    patch: { title: 42 },
  })
  expect(problems[0]?.message).toContain('"title"')
})

it('refuses a patch against a slot', () => {
  const doc = makeDoc()
  const slider = doc.addNode('root', 'slider')
  const problems = check(doc, {
    op: 'set_props',
    node: `${slider}:slides`,
    patch: { anything: 1 },
  })
  expect(problems[0]?.message).toContain('holds no props of its own')
})

it('accepts a well-typed patch', () => {
  const doc = makeDoc()
  const hero = doc.addNode('root', 'hero')
  expect(
    check(doc, { op: 'set_props', node: hero, patch: { title: 'ok' } }),
  ).toEqual([])
})

it('validates richtext nested in an array prop', () => {
  const doc = makeDoc()
  const list = doc.addNode('root', 'list')
  const problems = check(doc, {
    op: 'set_props',
    node: list,
    patch: {
      items: [{ body: { type: 'doc', content: [{ type: 'nope' }] } }],
    },
  })
  expect(problems[0]?.message).toContain('"items.0.body"')
})

it('rewrites a document link in richtext to the stored marker', () => {
  const doc = makeDoc()
  const list = doc.addNode('root', 'list')
  const attrs: Record<string, unknown> = {
    kind: 'document',
    document: PAGE_ROW,
  }

  expect(
    check(doc, {
      op: 'set_props',
      node: list,
      patch: { items: [{ body: linkedDoc(attrs) }] },
    }),
  ).toEqual([])
  expect(attrs['document']).toEqual({
    $link: true,
    id: PAGE_TARGET.documentId,
    slugPath: PAGE_TARGET.slugPath,
  })
})

it('builds an asset link in richtext from a bare id', () => {
  const doc = makeDoc()
  const list = doc.addNode('root', 'list')
  const attrs: Record<string, unknown> = {
    kind: 'asset',
    asset: { id: READY_IMAGE.id },
  }

  expect(
    check(doc, {
      op: 'set_props',
      node: list,
      patch: { items: [{ body: linkedDoc(attrs) }] },
    }),
  ).toEqual([])
  expect(attrs['asset']).toEqual({
    $asset: true,
    id: READY_IMAGE.id,
    kind: 'image',
  })
})

it('says only that an asset link resolves to nothing', () => {
  const doc = makeDoc()
  const list = doc.addNode('root', 'list')
  const problems = check(doc, {
    op: 'set_props',
    node: list,
    patch: {
      items: [
        {
          body: linkedDoc({
            kind: 'asset',
            asset: { id: UNKNOWN_ID },
          }),
        },
      ],
    },
  })
  expect(problems).toHaveLength(1)
  expect(problems[0]?.message).toContain('is not in the library')
})

it('refuses a document link naming a row that has no page', () => {
  const doc = makeDoc()
  const list = doc.addNode('root', 'list')
  const problems = check(doc, {
    op: 'set_props',
    node: list,
    patch: {
      items: [
        {
          body: linkedDoc({
            kind: 'document',
            document: crypto.randomUUID(),
          }),
        },
      ],
    },
  })
  expect(problems[0]?.message).toContain('no page for row')
})

it('reports what a dot path would leave the prop looking like', () => {
  const doc = makeDoc()
  const list = doc.addNode('root', 'list', { items: [{ body: {} }] })
  const problems = check(doc, {
    op: 'set_props',
    node: list,
    patch: { 'items.0.body': 'not an object' },
  })
  expect(problems.at(-1)?.message).toContain('would not be valid')
})

it('ignores damage the patch does not touch', () => {
  const doc = makeDoc()
  const list = doc.addNode('root', 'list', {
    items: [{ body: {} }, { body: {} }],
  })
  doc.setNodeField(list, 'items.1.body', 'already broken')
  expect(
    check(doc, {
      op: 'set_props',
      node: list,
      patch: {
        'items.0.body': {
          type: 'doc',
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'ok' }] },
          ],
        },
      },
    }),
  ).toEqual([])
})
