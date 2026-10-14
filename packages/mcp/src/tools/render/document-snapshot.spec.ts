import { expect, it } from 'vitest'

import { RenderSnapshotQuery } from '#graphql/operations.js'
import { answer, recordingClient } from '#tools/__fixtures__/tool-harness.js'
import { ToolErrorCode } from '#tools/result.js'

import {
  DOCUMENT_UNREADABLE,
  documentSnapshotArgs,
  NOTHING_PUBLISHED,
  readDocumentSnapshot,
} from './document-snapshot.js'

const root = [
  {
    id: 'hero-1',
    type: 'hero',
    props: {},
    children: [
      {
        id: 'hero-1:actions',
        type: '$slot',
        slotName: 'actions',
        props: {},
        children: [{ id: 'button-1', type: 'button', props: {}, children: [] }],
      },
    ],
  },
]

const draft = {
  kind: 'document' as const,
  documentId: 'doc-1',
  context: { at: null, variants: ['v-1'] },
  published: false,
}

function snapshotAnswer(
  resolvedDocument: unknown,
  deletedAt: string | null = null,
) {
  return answer(RenderSnapshotQuery, {
    document: { rowId: 'doc-1', deletedAt, resolvedDocument },
  })
}

const base = {
  tree: 'page' as const,
  documentId: 'doc-1',
  variantId: 'v-1',
  at: '2031-01-01T00:00:00.000Z',
}

it('documentSnapshotArgs: reads the draft of the pinned variant', () => {
  expect(documentSnapshotArgs({ ...base, source: 'draft', at: null })).toEqual({
    kind: 'document',
    documentId: 'doc-1',
    context: { at: null, variants: ['v-1'] },
    published: false,
    publishedSymbols: false,
  })
})

it('documentSnapshotArgs: lets the draft rule pick at a simulated date', () => {
  expect(documentSnapshotArgs({ ...base, source: 'draft' })).toEqual({
    kind: 'document',
    documentId: 'doc-1',
    context: { at: base.at },
    published: false,
    publishedSymbols: false,
  })
})

it('documentSnapshotArgs: reads live content at a date', () => {
  expect(documentSnapshotArgs({ ...base, source: 'published' })).toEqual({
    kind: 'document',
    documentId: 'doc-1',
    context: { at: base.at },
    published: true,
    publishedSymbols: false,
  })
})

it('documentSnapshotArgs: shows a template draft with published symbols, as the editor does', () => {
  expect(
    documentSnapshotArgs({ ...base, tree: 'template', source: 'published' }),
  ).toEqual({
    kind: 'document',
    documentId: 'doc-1',
    context: { at: base.at, variants: ['v-1'] },
    published: false,
    publishedSymbols: true,
  })
})

it('documentSnapshotArgs: carries the node id through', () => {
  expect(
    documentSnapshotArgs({ ...base, source: 'draft', nodeId: 'n-1' }).nodeId,
  ).toBe('n-1')
})

it('readDocumentSnapshot: passes the snapshot arguments through as query variables', async () => {
  const client = recordingClient()
  client.respondWith(snapshotAnswer({ root }))
  await readDocumentSnapshot(client.gql, { ...draft, publishedSymbols: true })
  expect(client.lastCall().variables).toEqual({
    documentId: 'doc-1',
    context: { at: null, variants: ['v-1'] },
    published: false,
    publishedSymbols: true,
  })
})

it('readDocumentSnapshot: returns the whole document', async () => {
  const client = recordingClient()
  client.respondWith(snapshotAnswer({ root }))
  await expect(
    readDocumentSnapshot(client.gql, { ...draft, published: true }),
  ).resolves.toEqual({ document: { root }, deleted: false })
})

it('readDocumentSnapshot: reports a document that is no longer in any tree', async () => {
  const client = recordingClient()
  client.respondWith(snapshotAnswer({ root }, '2031-01-01T00:00:00.000Z'))
  await expect(readDocumentSnapshot(client.gql, draft)).resolves.toMatchObject({
    deleted: true,
  })
})

it('readDocumentSnapshot: narrows to a nested node', async () => {
  const client = recordingClient()
  client.respondWith(snapshotAnswer({ root }))
  const { document } = await readDocumentSnapshot(client.gql, {
    ...draft,
    nodeId: 'button-1',
  })
  expect(document.root.map((node) => node.id)).toEqual(['button-1'])
})

it('readDocumentSnapshot: renders a slot id as its children', async () => {
  const client = recordingClient()
  client.respondWith(snapshotAnswer({ root }))
  const { document } = await readDocumentSnapshot(client.gql, {
    ...draft,
    nodeId: 'hero-1:actions',
  })
  expect(document.root.map((node) => node.id)).toEqual(['button-1'])
})

it('readDocumentSnapshot: refuses an unknown node', async () => {
  const client = recordingClient()
  client.respondWith(snapshotAnswer({ root }))
  await expect(
    readDocumentSnapshot(client.gql, { ...draft, nodeId: 'missing' }),
  ).rejects.toThrow('No node "missing"')
})

it('readDocumentSnapshot: explains a null resolution', async () => {
  const client = recordingClient()
  client.respondWith(snapshotAnswer(null))
  await expect(
    readDocumentSnapshot(client.gql, { ...draft, published: true }),
  ).rejects.toThrow(NOTHING_PUBLISHED)
})

it('readDocumentSnapshot: codes the failures so the preview app can localize them', async () => {
  const client = recordingClient()
  client.respondWith(snapshotAnswer(null))
  await expect(
    readDocumentSnapshot(client.gql, { ...draft, published: true }),
  ).rejects.toMatchObject({ code: ToolErrorCode.NothingPublished })
})

it('readDocumentSnapshot: does not blame publishing for an unreadable draft', async () => {
  const client = recordingClient()
  client.respondWith(snapshotAnswer(null))
  await expect(readDocumentSnapshot(client.gql, draft)).rejects.toThrow(
    DOCUMENT_UNREADABLE,
  )
})
