import { createPageDocument, type SchemaRegistry } from '@rblocks/core/cms'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import { z } from 'zod'

import type { ApplyContext } from './apply.js'
import type { EditOp } from './ops.js'
import type { RichTextEditTarget } from './richtext-edit.js'

import { applyOp } from './apply.js'

const registry = {
  hero: {
    type: 'hero',
    props: z.object({ title: z.string().optional() }),
    defaultValues: () => ({ title: 'Seeded title' }),
    externalFields: [],
  },
  slider: {
    type: 'slider',
    props: z.object({}),
    slots: { slides: { allowedTypes: [{ type: 'hero' }] } },
    defaultSlots: { slides: [{ type: 'hero' }, { type: 'hero' }] },
    externalFields: [],
  },
  stack: {
    type: 'stack',
    props: z.object({}),
    slots: { children: {} },
    externalFields: [],
  },
  gallery: {
    type: 'gallery',
    props: z.object({}),
    slots: { tiles: {}, caption: {} },
    defaultSlots: {
      tiles: [{ type: 'hero' }, { type: 'hero' }],
      caption: [{ type: 'hero' }],
    },
    externalFields: [],
  },
  banner: {
    type: 'banner',
    props: z.object({
      brand: z.object({
        name: z.string(),
        eyebrow: z.string().default('from prop schema'),
      }),
    }),
    defaultValues: () => ({
      brand: { name: 'Seeded name', eyebrow: 'from defaultValues' },
    }),
    externalFields: [],
  },
} as unknown as SchemaRegistry

function makeDoc() {
  return createPageDocument({ ydoc: new Y.Doc(), registry })
}

function apply(
  doc: ReturnType<typeof makeDoc>,
  op: EditOp,
  ctx: Partial<ApplyContext> = {},
) {
  return applyOp(doc, op, 0, {
    symbols: new Map(),
    richtext: new Map(),
    refs: new Map(),
    ...ctx,
  })
}

describe('applyOp', () => {
  it('returns the id of the node an add_component created', () => {
    const doc = makeDoc()
    const id = apply(doc, { op: 'add_component', parent: 'root', type: 'hero' })
    expect(id).toBeTruthy()
    expect(doc.getNodeType(id!)).toBe('hero')
  })

  it('returns an id that addresses the node for a later op', () => {
    const doc = makeDoc()
    const id = apply(doc, { op: 'add_component', parent: 'root', type: 'hero' })
    apply(doc, { op: 'set_node_name', node: id!, name: 'Renamed' })
    expect(doc.getNodeName(id!)).toBe('Renamed')
  })

  it('builds a usable slot id from the returned id', () => {
    const doc = makeDoc()
    const id = apply(doc, {
      op: 'add_component',
      parent: 'root',
      type: 'stack',
    })
    const child = apply(doc, {
      op: 'add_component',
      parent: `${id!}:children`,
      type: 'hero',
    })
    expect(doc.getChildren(`${id!}:children`)).toContain(child)
  })

  it('materialises defaultSlots children, which the caller did not ask for', () => {
    // describe_component advertises this so a caller does not append to a slot
    // that already holds content.
    const doc = makeDoc()
    const id = apply(doc, {
      op: 'add_component',
      parent: 'root',
      type: 'slider',
    })
    expect(doc.getChildren(`${id!}:slides`)).toHaveLength(2)
  })

  it('creates every slot empty but addressable when seedDefaultSlots is false', () => {
    const doc = makeDoc()
    const id = apply(doc, {
      op: 'add_component',
      parent: 'root',
      type: 'slider',
      seedDefaultSlots: false,
    })
    expect(doc.getChildren(`${id!}:slides`)).toEqual([])
    expect(doc.getNodeType(`${id!}:slides`)).toBe('$slot')
  })

  it('empties only the slots seedDefaultSlots names', () => {
    const doc = makeDoc()
    const id = apply(doc, {
      op: 'add_component',
      parent: 'root',
      type: 'gallery',
      seedDefaultSlots: ['tiles'],
    })
    expect(doc.getChildren(`${id!}:tiles`)).toEqual([])
    expect(doc.getChildren(`${id!}:caption`)).toHaveLength(1)
  })

  it('resolves a ref parent to the slot of the node it names', () => {
    const doc = makeDoc()
    const slider = apply(doc, {
      op: 'add_component',
      parent: 'root',
      type: 'slider',
      ref: 's',
      seedDefaultSlots: false,
    })
    const slide = apply(
      doc,
      { op: 'add_component', parent: '@s:slides', type: 'hero' },
      { refs: new Map([['s', slider!]]) },
    )
    expect(doc.getChildren(`${slider!}:slides`)).toEqual([slide])
  })

  it('creates nothing for a ref that resolves to no node', () => {
    const doc = makeDoc()
    expect(
      apply(doc, {
        op: 'add_component',
        parent: '@missing:slides',
        type: 'hero',
      }),
    ).toBeNull()
    expect(doc.getChildren('root')).toEqual([])
  })

  it('applies defaultValues to props the op omitted', () => {
    const doc = makeDoc()
    const id = apply(doc, { op: 'add_component', parent: 'root', type: 'hero' })
    expect(doc.getNode(id!)?.props).toMatchObject({ title: 'Seeded title' })
  })

  it('merges defaultValues only one level deep', () => {
    // Documented contract: a partial nested object replaces the default
    // wholesale, and the sibling falls back to its own prop-schema default
    // rather than the seeded one.
    const doc = makeDoc()
    const id = apply(doc, {
      op: 'add_component',
      parent: 'root',
      type: 'banner',
      props: { brand: { name: 'Provided' } },
    })
    expect(doc.getNode(id!)?.props).toMatchObject({
      brand: { name: 'Provided', eyebrow: 'from prop schema' },
    })
  })

  it.each([
    ['set_node_name', { op: 'set_node_name', name: 'x' }],
    ['delete', { op: 'delete' }],
    ['duplicate', { op: 'duplicate' }],
  ])('reports no created id for a %s op', (_label, partial) => {
    const doc = makeDoc()
    const node = apply(doc, {
      op: 'add_component',
      parent: 'root',
      type: 'hero',
    })
    expect(apply(doc, { ...partial, node } as EditOp)).toBeNull()
  })

  it('reports no created id for set_document_meta', () => {
    const doc = makeDoc()
    expect(
      apply(doc, { op: 'set_document_meta', patch: { title: 'Hello' } }),
    ).toBeNull()
    expect(doc.getMetaFields()).not.toBeNull()
  })

  it('writes the prepared target for edit_richtext, and nothing without one', () => {
    const doc = makeDoc()
    const id = apply(doc, { op: 'add_component', parent: 'root', type: 'hero' })
    const op: EditOp = {
      op: 'edit_richtext',
      node: id!,
      path: 'title',
      edits: [{ action: 'append', content: { type: 'paragraph' } }],
    }
    expect(apply(doc, op)).toBeNull()
    expect(doc.getNode(id!)?.props).toMatchObject({ title: 'Seeded title' })

    const target: RichTextEditTarget = {
      json: {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'Written' }] },
        ],
      },
      changed: [0],
    }
    expect(apply(doc, op, { richtext: new Map([[0, target]]) })).toBeNull()
    expect(String(doc.getNode(id!)?.props?.['title'])).toContain('Written')
  })
})
