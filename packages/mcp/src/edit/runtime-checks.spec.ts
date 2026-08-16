import { createPageDocument, type SchemaRegistry } from '@rblocks/core/cms'
import { asset, link } from '@rblocks/core/fields'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import { z } from 'zod'

import type { ComponentDescriptor } from '../registry/project-schema.js'
import type { EditOp } from './ops.js'
import type { ResolvedAsset } from './resolve-assets.js'
import type { ResolvedLink } from './resolve-links.js'

import { collectReferenceFields } from '../registry/reference-fields.js'
import { linkedDoc } from './__fixtures__/pm.js'
import { runtimeOpProblems } from './runtime-checks.js'

const registry = {
  hero: {
    type: 'hero',
    props: z.object({
      title: z.string().optional(),
      image: asset({ label: 'Background image' }),
      cta: link(),
    }),
    externalFields: [],
  },
  slider: {
    type: 'slider',
    props: z.object({}),
    slots: { slides: { allowedTypes: [{ type: 'hero' }] } },
    externalFields: [],
  },
  stack: {
    type: 'stack',
    props: z.object({}),
    slots: { children: {} },
    externalFields: [],
  },
  list: {
    type: 'list',
    props: z.object({
      items: z.array(z.object({ body: z.object({}).loose() })),
    }),
    externalFields: [],
  },
} as unknown as SchemaRegistry

function descriptor(type: string, extra: Partial<ComponentDescriptor> = {}) {
  return {
    type,
    propsSchema: {},
    slots: [],
    externalFields: [],
    richText: [],
    references: collectReferenceFields(registry[type]!.props),
    ...extra,
  }
}

const components: ComponentDescriptor[] = [
  descriptor('hero'),
  descriptor('slider', {
    slots: [{ name: 'slides', allowedTypes: ['hero'] }],
  }),
  descriptor('stack', { slots: [{ name: 'children', allowedTypes: [] }] }),
  descriptor('list', {
    richText: [
      {
        path: 'items.*.body',
        features: 'auto',
        assetKinds: 'any',
        headingLevels: [1, 2, 3, 4, 5, 6],
        example: {
          type: 'doc',
          content: [
            { type: 'paragraph', content: [{ type: 'text', text: 'Example' }] },
          ],
        },
      },
    ],
  }),
]

const READY_IMAGE: ResolvedAsset = {
  id: '019f9fff-3882-703d-9ffe-f91cf3decf2a',
  kind: 'image',
  width: 1920,
  height: 1330,
  thumbhash: 'abc',
}

const PAGE_ROW = '019fa003-06b5-7f93-8feb-6538453c17f7'
const PAGE_TARGET: ResolvedLink = {
  documentId: '2d9985a9-00fb-4e66-8ee6-1dfdb9ec2247',
  slugPath: 'greek-getaway',
}

function makeDoc() {
  const ydoc = new Y.Doc()
  return createPageDocument({ ydoc, registry })
}

function check(doc: ReturnType<typeof makeDoc>, ...ops: EditOp[]) {
  return runtimeOpProblems(doc, ops, {
    components,
    schemaRegistry: registry,
    documentTypes: {},
    symbols: new Map(),
    assets: new Map([[READY_IMAGE.id, READY_IMAGE]]),
    links: new Map([[PAGE_ROW, PAGE_TARGET]]),
  })
}

describe('runtimeOpProblems', () => {
  it('allows adding at the document root', () => {
    // `root` is not a node in `values`; asking canDropType about it throws
    // internally, which read as a refusal until this was special-cased.
    const doc = makeDoc()
    expect(
      check(doc, { op: 'add_component', parent: 'root', type: 'hero' }),
    ).toEqual([])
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
    // The slot exists only once this batch creates its component, so the
    // document cannot answer — refProblems already did, from the descriptors.
    const doc = makeDoc()
    expect(
      check(doc, { op: 'add_component', parent: '@s:slides', type: 'hero' }),
    ).toEqual([])
    expect(
      runtimeOpProblems(
        doc,
        [{ op: 'add_symbol_ref', parent: '@s:slides', symbol: 'row-1' }],
        {
          components,
          schemaRegistry: registry,
          documentTypes: {},
          symbols: new Map([[0, 'doc-1']]),
          assets: new Map(),
          links: new Map(),
        },
      ),
    ).toEqual([])
  })

  it('rejects ops against a node that does not exist', () => {
    const doc = makeDoc()
    expect(check(doc, { op: 'delete', node: 'missing' })[0]?.message).toContain(
      'No node "missing"',
    )
  })

  it('refuses invalid creation props before the transaction, not inside it', () => {
    // addNode parses props too but THROWS inside ydoc.transact, which does
    // not roll back — an invalid op mid-batch would still broadcast earlier ops.
    const doc = makeDoc()
    const problems = check(doc, {
      op: 'add_component',
      parent: 'root',
      type: 'hero',
      props: { title: 42 },
    })
    expect(problems[0]?.message).toContain('Invalid props')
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
    // safeParse strips an undeclared key rather than refusing it, and
    // populatePropsFromSchema then writes it into the node verbatim.
    const doc = makeDoc()
    const problems = check(doc, {
      op: 'add_component',
      parent: 'root',
      type: 'hero',
      props: { titel: 'typo' },
    })
    expect(problems[0]?.message).toContain('is not a prop of "hero"')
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

  describe('reference props', () => {
    it('builds an asset reference from a bare id', () => {
      const doc = makeDoc()
      const hero = doc.addNode('root', 'hero')
      const op: EditOp = {
        op: 'set_props',
        node: hero,
        patch: { image: READY_IMAGE.id },
      }
      expect(check(doc, op)).toEqual([])
      expect(op.patch['image']).toEqual({
        $asset: true,
        id: READY_IMAGE.id,
        kind: 'image',
        width: 1920,
        height: 1330,
        thumbhash: 'abc',
      })
    })

    it('rebuilds the snapshot a caller supplied rather than trusting it', () => {
      const doc = makeDoc()
      const hero = doc.addNode('root', 'hero')
      const op: EditOp = {
        op: 'set_props',
        node: hero,
        patch: {
          image: {
            $asset: true,
            id: READY_IMAGE.id,
            kind: 'video',
            width: 10,
            thumbhash: 'stale',
          },
        },
      }
      expect(check(doc, op)).toEqual([])
      expect(op.patch['image']).toMatchObject({
        kind: 'image',
        width: 1920,
        thumbhash: 'abc',
      })
    })

    it('builds a page link from a tree row id', () => {
      const doc = makeDoc()
      const hero = doc.addNode('root', 'hero')
      const op: EditOp = {
        op: 'set_props',
        node: hero,
        patch: { cta: PAGE_ROW },
      }
      expect(check(doc, op)).toEqual([])
      expect(op.patch['cta']).toEqual({
        $link: true,
        id: PAGE_TARGET.documentId,
        slugPath: PAGE_TARGET.slugPath,
      })
    })

    it('clears a reference with null', () => {
      const doc = makeDoc()
      const hero = doc.addNode('root', 'hero')
      const op: EditOp = {
        op: 'set_props',
        node: hero,
        patch: { image: null },
      }
      expect(check(doc, op)).toEqual([])
      expect(op.patch['image']).toBeNull()
    })

    it('resolves creation props too', () => {
      const doc = makeDoc()
      const op: EditOp = {
        op: 'add_component',
        parent: 'root',
        type: 'hero',
        props: { image: { id: READY_IMAGE.id } },
      }
      expect(check(doc, op)).toEqual([])
      expect(op.props?.['image']).toMatchObject({ $asset: true, kind: 'image' })
    })

    it('says only that an id resolves to nothing', () => {
      // The raw id stays in place when nothing could be built from it, so a
      // schema complaint about it would describe input, not storage.
      const doc = makeDoc()
      const hero = doc.addNode('root', 'hero')
      const problems = check(doc, {
        op: 'set_props',
        node: hero,
        patch: { image: '019f9fff-0000-7000-8000-000000000000' },
      })
      expect(problems).toHaveLength(1)
      expect(problems[0]?.message).toContain('is not in the library')
    })

    it('refuses a link id that is not a page row', () => {
      const doc = makeDoc()
      const hero = doc.addNode('root', 'hero')
      const problems = check(doc, {
        op: 'set_props',
        node: hero,
        patch: { cta: PAGE_TARGET.documentId },
      })
      expect(problems[0]?.message).toContain('is not a row id')
    })

    it('refuses a patch that addresses a field inside a reference', () => {
      // The hole that produced stored values with an id and no kind: the leaf
      // schema is a uuid, so nothing below this level can catch it.
      const doc = makeDoc()
      const hero = doc.addNode('root', 'hero')
      const problems = check(doc, {
        op: 'set_props',
        node: hero,
        patch: { 'image.id': READY_IMAGE.id },
      })
      expect(problems[0]?.message).toContain(
        'addresses a field inside an asset reference',
      )
      expect(problems[0]?.message).toContain('{"image": "<id>"}')
      // The second message is what the Properties sidebar would say about the
      // value this write leaves behind, in the same words.
      expect(problems[1]?.message).toContain('would not be valid')
      expect(problems[1]?.message).toContain('at kind')
    })
  })

  describe('set_props against the field schema', () => {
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
      // A slot has no props schema, so nothing about the patch is checkable —
      // setNodeField would write it into the slot's props map regardless.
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
      // The constraint path is `items.*.body`, so an exact-path lookup finds
      // nothing and the value would reach storage unchecked.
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
      // Validating before resolving demanded a `$asset` callers must not write.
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
                asset: { id: '019f9fff-0000-7000-8000-000000000000' },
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
  })

  describe('move', () => {
    it('allows a legal move into a slot', () => {
      const doc = makeDoc()
      const slider = doc.addNode('root', 'slider')
      const hero = doc.addNode('root', 'hero')
      expect(
        check(doc, {
          op: 'move',
          node: hero,
          target: slider,
          position: 'inside',
          slot: 'slides',
        }),
      ).toEqual([])
    })

    it('refuses a move into the node itself or its own subtree', () => {
      // moveChildToParent throws on the cycle inside ydoc.transact, which
      // does not roll back — every earlier op in the batch would still broadcast.
      const doc = makeDoc()
      const outer = doc.addNode('root', 'stack')
      const inner = doc.addNode(`${outer}:children`, 'stack')
      expect(
        check(doc, {
          op: 'move',
          node: outer,
          target: inner,
          position: 'inside',
        })[0]?.message,
      ).toContain('into its own subtree')
      expect(
        check(doc, {
          op: 'move',
          node: outer,
          target: outer,
          position: 'inside',
        })[0]?.message,
      ).toContain('into its own subtree')
    })

    it('refuses a target that has no slots', () => {
      const doc = makeDoc()
      const hero = doc.addNode('root', 'hero')
      const other = doc.addNode('root', 'hero')
      expect(
        check(doc, {
          op: 'move',
          node: hero,
          target: other,
          position: 'inside',
        })[0]?.message,
      ).toContain('declares no slots')
    })

    it('refuses an unknown slot name', () => {
      const doc = makeDoc()
      const slider = doc.addNode('root', 'slider')
      const hero = doc.addNode('root', 'hero')
      expect(
        check(doc, {
          op: 'move',
          node: hero,
          target: slider,
          position: 'inside',
          slot: 'nope',
        })[0]?.message,
      ).toContain('has no slot "nope"')
    })

    it('refuses a target that does not exist, and the root as a target', () => {
      const doc = makeDoc()
      const hero = doc.addNode('root', 'hero')
      expect(
        check(doc, {
          op: 'move',
          node: hero,
          target: 'gone',
          position: 'after',
        })[0]?.message,
      ).toContain('No node "gone"')
      expect(
        check(doc, {
          op: 'move',
          node: hero,
          target: 'root',
          position: 'inside',
        })[0]?.message,
      ).toContain('root cannot be a move target')
    })

    it('refuses a type the destination slot does not accept', () => {
      const doc = makeDoc()
      const slider = doc.addNode('root', 'slider')
      const other = doc.addNode('root', 'slider')
      expect(
        check(doc, {
          op: 'move',
          node: other,
          target: slider,
          position: 'inside',
          slot: 'slides',
        })[0]?.message,
      ).toContain('not an allowed child')
    })
  })
})
