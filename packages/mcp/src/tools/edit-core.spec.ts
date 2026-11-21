import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import { createPageDocument, type SchemaRegistry } from '@rblocks/core/cms'
import { serializeMetaFields } from '@rblocks/core/cms/static'
import { serializeWithFragments } from '@rblocks/core/yjs'
import { expect, it } from 'vitest'
import * as Y from 'yjs'
import * as z from 'zod'

import type { EditOp } from '#edit/ops.js'

import { metadataRevision, nodeRevision } from '#edit/node-revision.js'
import { projectDocumentTypeRegistry } from '#registry/document-types.js'
import { projectSchemaRegistry } from '#registry/project-schema.js'

import { editContext } from './__fixtures__/edit-context.js'
import { applyBatch, EditOpsSchema } from './edit-core.js'

const NO_RESOLUTIONS = {
  symbols: new Map(),
  assets: new Map(),
  links: new Map(),
  items: new Map(),
  lookups: new Map(),
}

it('refuses a batch whose later op fails after an earlier one, leaving the document as it was', () => {
  const { ctx } = editContext()
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: ctx.schemaRegistry,
  })
  const slider = doc.addNode('root', 'slider', {})
  const [slide] = doc.getChildren(`${slider}:slides`)
  const before = Y.encodeStateVector(doc.ydoc)

  const outcome = applyBatch(
    doc,
    ctx,
    [
      { op: 'delete', node: slider },
      { op: 'set_props', node: slide!, patch: { title: 'gone' } },
    ],
    NO_RESOLUTIONS,
  )

  expect(outcome.problems).toMatchObject([
    { index: 1, message: expect.stringContaining('removed by an earlier op') },
  ])
  expect(Y.encodeStateVector(doc.ydoc)).toEqual(before)
  expect(doc.getNodeType(slider)).toBe('slider')
})

it('refuses a move whose target an earlier op removed', () => {
  const { ctx } = editContext()
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: ctx.schemaRegistry,
  })
  const hero = doc.addNode('root', 'hero', {})
  const slider = doc.addNode('root', 'slider', {})
  const before = Y.encodeStateVector(doc.ydoc)

  const outcome = applyBatch(
    doc,
    ctx,
    [
      { op: 'delete', node: slider },
      { op: 'move', node: hero, target: slider, position: 'after' },
    ],
    NO_RESOLUTIONS,
  )

  expect(outcome.problems).toMatchObject([
    {
      index: 1,
      message: `"${slider}" is removed by an earlier op in this batch`,
    },
  ])
  expect(Y.encodeStateVector(doc.ydoc)).toEqual(before)
})

it('addresses nodes this batch creates or copies by their ref', () => {
  const { ctx } = editContext()
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: ctx.schemaRegistry,
  })

  const outcome = applyBatch(
    doc,
    ctx,
    [
      { op: 'add_component', parent: 'root', type: 'hero', ref: 'h' },
      { op: 'set_props', node: '@h', patch: { title: 'First' } },
      { op: 'duplicate', node: '@h', ref: 'copy' },
      { op: 'set_node_name', node: '@copy', name: 'Copy' },
    ],
    NO_RESOLUTIONS,
  )

  expect(outcome.problems).toEqual([])
  const [hero, copy] = outcome.created
  expect(copy).toMatchObject({ index: 2, type: 'hero', ref: 'copy' })
  expect(doc.getNodeField(copy!.id, 'title')).toBe('First')
  expect(doc.getNodeName(copy!.id)).toBe('Copy')
  expect(doc.getNodeName(hero!.id)).not.toBe('Copy')
  expect(outcome.revisions).toEqual({})
})

interface Tag {
  __id: string
  title: string
}

const Tags = z.array(z.object({ title: z.string() }))

const tagRegistry = {
  tags: { type: 'tags', props: z.object({ items: Tags }), externalFields: [] },
} as unknown as SchemaRegistry

const tagDocumentTypes: DocumentTypeRegistry = {
  listing: {
    type: 'listing',
    meta: z.object({ tags: Tags.optional() }),
    externalFields: [],
  },
}

function tagDoc() {
  const ctx = {
    ...editContext().ctx,
    schemaRegistry: tagRegistry,
    components: projectSchemaRegistry(tagRegistry),
    documentTypes: projectDocumentTypeRegistry(tagDocumentTypes),
    documentTypeRegistry: tagDocumentTypes,
  }
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: tagRegistry,
    type: 'listing',
    documentTypeRegistry: tagDocumentTypes,
  })
  const node = doc.addNode('root', 'tags', {
    items: [{ title: 'a' }, { title: 'b' }],
  })
  const items = () =>
    (serializeWithFragments(doc.getNodeProps(node)) as { items: Tag[] }).items
  const apply = (...ops: EditOp[]) => applyBatch(doc, ctx, ops, NO_RESOLUTIONS)
  return { doc, node, items, apply }
}

it('writes a list read back unchanged without touching the document', () => {
  const { doc, node, items, apply } = tagDoc()
  const before = Y.encodeStateVector(doc.ydoc)

  const outcome = apply({ op: 'set_props', node, patch: { items: items() } })

  expect(outcome.problems).toEqual([])
  expect(Y.encodeStateVector(doc.ydoc)).toEqual(before)
})

it('keeps a list item under its `__id` when the list is reordered and extended', () => {
  const { node, items, apply } = tagDoc()
  const [a, b] = items() as [Tag, Tag]

  apply({
    op: 'set_props',
    node,
    patch: {
      items: [b, { __id: 'made-up', title: 'new' }, { ...a, title: 'A' }],
    },
  })

  const [first, added, last] = items() as [Tag, Tag, Tag]
  expect([first, last]).toEqual([b, { ...a, title: 'A' }])
  expect(added.title).toBe('new')
  expect([a.__id, b.__id, 'made-up']).not.toContain(added.__id)
})

it('creates a component from props carrying `__id`, as fresh items', () => {
  const { doc, items, apply } = tagDoc()
  const read = items()

  const outcome = apply({
    op: 'add_component',
    parent: 'root',
    type: 'tags',
    props: { items: read },
  })

  expect(outcome.problems).toEqual([])
  const copy = serializeWithFragments(
    doc.getNodeProps(outcome.created[0]!.id),
  ) as { items: Tag[] }
  expect(copy.items.map((tag) => tag.title)).toEqual(['a', 'b'])
  expect(copy.items.map((tag) => tag.__id)).not.toEqual(
    read.map((tag) => tag.__id),
  )
})

it('writes a metadata list read back unchanged without touching the document', () => {
  const { doc, apply } = tagDoc()
  const write = (tags: unknown) =>
    apply({ op: 'set_document_meta', patch: { tags } })
  write([{ title: 'a' }, { title: 'b' }])
  const { tags } = serializeMetaFields(doc) as { tags: Tag[] }
  const before = Y.encodeStateVector(doc.ydoc)

  expect(write(tags).problems).toEqual([])
  expect(Y.encodeStateVector(doc.ydoc)).toEqual(before)
})

it('refuses a set_props whose `revision` the node has moved past, and hands out the next one', () => {
  const { doc, node, items, apply } = tagDoc()
  const read = nodeRevision(doc, node)!
  const retitle = (revision: string, title: string) =>
    apply(
      { op: 'set_props', node, revision, patch: { 'items.0.title': title } },
      { op: 'set_props', node, revision, patch: { 'items.1.title': title } },
    )

  const first = retitle(read, 'mine')
  expect(first.problems).toEqual([])
  expect(first.revisions).toEqual({ [node]: nodeRevision(doc, node) })

  doc.setNodeField(node, 'items.0.title', 'theirs')
  const stale = retitle(first.revisions[node]!, 'lost')
  expect(stale.problems).toMatchObject([
    { index: 0, message: expect.stringContaining('changed since it was read') },
    { index: 1, message: expect.stringContaining('changed since it was read') },
  ])
  expect(items().map((tag) => tag.title)).toEqual(['theirs', 'mine'])
})

it('refuses a set_document_meta whose `revision` the metadata has moved past', () => {
  const { doc, apply } = tagDoc()
  const write = (title: string, revision?: string) =>
    apply({ op: 'set_document_meta', revision, patch: { tags: [{ title }] } })

  const first = write('mine', metadataRevision(doc))
  expect(first.problems).toEqual([])
  expect(first.metadataRevision).toBe(metadataRevision(doc))
  expect(write('theirs').metadataRevision).toBeUndefined()

  expect(write('lost', first.metadataRevision).problems).toMatchObject([
    { message: expect.stringContaining('The metadata changed since') },
  ])
})

it('notes a list written without `__id`s over the items it held', () => {
  const { node, items, apply } = tagDoc()
  const rewrite = (list: unknown) =>
    apply({ op: 'set_props', node, patch: { items: list } })

  expect(rewrite(items()).notes).toEqual([])
  expect(rewrite([{ title: 'c' }]).notes).toEqual([
    expect.stringContaining('"items" was written without `__id`s'),
  ])
  expect(rewrite([]).notes).toEqual([])
})

it('caps the ops of one batch', () => {
  const ops = (count: number) =>
    Array.from({ length: count }, () => ({ op: 'delete', node: 'n1' }))
  expect(EditOpsSchema.safeParse(ops(200)).success).toBe(true)
  expect(EditOpsSchema.safeParse(ops(201)).success).toBe(false)
})
