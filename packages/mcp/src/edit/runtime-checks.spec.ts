import { createPageDocument, type SchemaRegistry } from '@rblocks/core/cms'
import { asset, link } from '@rblocks/core/fields'
import { type DocumentTypeRegistry, field } from '@rblocks/core/schema'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import { z } from 'zod'

import type { ComponentDescriptor } from '#registry/project-schema.js'

import { projectDocumentTypeRegistry } from '#registry/document-types.js'
import { collectReferenceFields } from '#registry/reference-fields.js'

import type { EditOp } from './ops.js'

import { linkedDoc } from './__fixtures__/pm.js'
import {
  PAGE_ROW,
  PAGE_TARGET,
  READY_IMAGE,
  READY_IMAGE_MARKER,
  UNKNOWN_ID,
} from './__fixtures__/resolutions.js'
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
  card: {
    type: 'card',
    props: z.object({
      seo: z.object({ title: z.string().optional() }).optional(),
      bag: z.record(z.string(), z.unknown()).optional(),
    }),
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
  descriptor('card'),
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

const documentTypeRegistry: DocumentTypeRegistry = {
  page: {
    type: 'page',
    meta: z.object({
      ogImageUrl: asset(),
      related: link(),
      summary: field.richtext({ assets: {} }),
      seo: z.object({ title: z.string().optional() }).optional(),
    }),
    externalFields: [],
  },
  restrictedPage: {
    type: 'restrictedPage',
    meta: z.object({}),
    allowedTypes: [registry['slider']!, registry['stack']!],
    externalFields: [],
  },
}
const documentTypes = projectDocumentTypeRegistry(documentTypeRegistry)

function makeDoc(type?: string) {
  return createPageDocument({
    ydoc: new Y.Doc(),
    registry,
    type,
    documentTypeRegistry,
  })
}

function check(doc: ReturnType<typeof makeDoc>, ...ops: EditOp[]) {
  return runtimeOpProblems(doc, ops, {
    components,
    schemaRegistry: registry,
    documentTypes,
    documentTypeRegistry,
    symbols: new Map(),
    assets: new Map([[READY_IMAGE.id, READY_IMAGE]]),
    links: new Map([[PAGE_ROW, PAGE_TARGET]]),
  })
}

describe('runtimeOpProblems', () => {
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
    const problems = runtimeOpProblems(
      doc,
      [{ op: 'add_symbol_ref', parent: 'root', symbol: 'row-1' }],
      {
        components,
        schemaRegistry: registry,
        documentTypes,
        documentTypeRegistry,
        symbols: new Map([[0, 'doc-1']]),
        assets: new Map(),
        links: new Map(),
      },
    )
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
      runtimeOpProblems(
        doc,
        [{ op: 'add_symbol_ref', parent: '@s:slides', symbol: 'row-1' }],
        {
          components,
          schemaRegistry: registry,
          documentTypes,
          documentTypeRegistry,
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
      expect(op.patch['image']).toEqual(READY_IMAGE_MARKER)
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
      const doc = makeDoc()
      const hero = doc.addNode('root', 'hero')
      const problems = check(doc, {
        op: 'set_props',
        node: hero,
        patch: { image: UNKNOWN_ID },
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

  describe('set_document_meta', () => {
    function checkMeta(patch: Record<string, unknown>) {
      return check(makeDoc('page'), { op: 'set_document_meta', patch })
    }

    it('builds an asset reference in metadata from a bare id', () => {
      const patch = { ogImageUrl: READY_IMAGE.id }
      expect(checkMeta(patch)).toEqual([])
      expect(patch.ogImageUrl).toEqual(READY_IMAGE_MARKER)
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
      expect(checkMeta({ summary })[0]?.message).toContain(
        'plain `image` nodes',
      )
    })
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
