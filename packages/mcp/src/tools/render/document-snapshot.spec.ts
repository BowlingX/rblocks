import { describe, expect, it } from 'vitest'

import { RenderSnapshotQuery } from '#graphql/operations.js'
import { answer, recordingClient } from '#tools/__fixtures__/tool-harness.js'
import { ToolErrorCode } from '#tools/tool-error.js'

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
  variantId: 'v-1',
  at: null,
}

function snapshotAnswer(
  resolvedDocument: unknown,
  deletedAt: string | null = null,
) {
  return answer(RenderSnapshotQuery, {
    document: { rowId: 'doc-1', deletedAt, resolvedDocument },
  })
}

describe('documentSnapshotArgs', () => {
  const base = {
    tree: 'page' as const,
    documentId: 'doc-1',
    variantId: 'v-1',
    at: '2031-01-01T00:00:00.000Z',
  }

  it('reads a draft by variant', () => {
    expect(
      documentSnapshotArgs({ ...base, source: 'draft', at: null }),
    ).toEqual({
      kind: 'document',
      documentId: 'doc-1',
      variantId: 'v-1',
      at: null,
      publishedSymbols: false,
    })
  })

  it('reads the published mirror at a date', () => {
    expect(documentSnapshotArgs({ ...base, source: 'published' })).toEqual({
      kind: 'document',
      documentId: 'doc-1',
      variantId: null,
      at: base.at,
      publishedSymbols: false,
    })
  })

  it('shows a template draft with published symbols, as the editor does', () => {
    expect(
      documentSnapshotArgs({ ...base, tree: 'template', source: 'published' }),
    ).toEqual({
      kind: 'document',
      documentId: 'doc-1',
      variantId: 'v-1',
      at: base.at,
      publishedSymbols: true,
    })
  })

  it('carries the node id through', () => {
    expect(
      documentSnapshotArgs({ ...base, source: 'draft', nodeId: 'n-1' }).nodeId,
    ).toBe('n-1')
  })
})

describe('readDocumentSnapshot', () => {
  it('passes the snapshot arguments through as query variables', async () => {
    const client = recordingClient()
    client.respondWith(snapshotAnswer({ root }))
    await readDocumentSnapshot(client.gql, { ...draft, publishedSymbols: true })
    expect(client.lastCall().variables).toEqual({
      documentId: 'doc-1',
      variantId: 'v-1',
      at: null,
      publishedSymbols: true,
    })
  })

  it('returns the whole document', async () => {
    const client = recordingClient()
    client.respondWith(snapshotAnswer({ root }))
    await expect(
      readDocumentSnapshot(client.gql, { ...draft, variantId: null }),
    ).resolves.toEqual({ document: { root }, deleted: false })
  })

  it('reports a document that is no longer in any tree', async () => {
    const client = recordingClient()
    client.respondWith(snapshotAnswer({ root }, '2031-01-01T00:00:00.000Z'))
    await expect(
      readDocumentSnapshot(client.gql, draft),
    ).resolves.toMatchObject({ deleted: true })
  })

  it('narrows to a nested node', async () => {
    const client = recordingClient()
    client.respondWith(snapshotAnswer({ root }))
    const { document } = await readDocumentSnapshot(client.gql, {
      ...draft,
      nodeId: 'button-1',
    })
    expect(document.root.map((node) => node.id)).toEqual(['button-1'])
  })

  it('renders a slot id as its children', async () => {
    const client = recordingClient()
    client.respondWith(snapshotAnswer({ root }))
    const { document } = await readDocumentSnapshot(client.gql, {
      ...draft,
      nodeId: 'hero-1:actions',
    })
    expect(document.root.map((node) => node.id)).toEqual(['button-1'])
  })

  it('refuses an unknown node', async () => {
    const client = recordingClient()
    client.respondWith(snapshotAnswer({ root }))
    await expect(
      readDocumentSnapshot(client.gql, { ...draft, nodeId: 'missing' }),
    ).rejects.toThrow('No node "missing"')
  })

  it('explains a null resolution', async () => {
    const client = recordingClient()
    client.respondWith(snapshotAnswer(null))
    await expect(
      readDocumentSnapshot(client.gql, { ...draft, variantId: null }),
    ).rejects.toThrow(NOTHING_PUBLISHED)
  })

  it('codes the failures so the preview app can localize them', async () => {
    const client = recordingClient()
    client.respondWith(snapshotAnswer(null))
    await expect(
      readDocumentSnapshot(client.gql, { ...draft, variantId: null }),
    ).rejects.toMatchObject({ code: ToolErrorCode.NothingPublished })
  })

  it('does not blame publishing for an unreadable draft', async () => {
    const client = recordingClient()
    client.respondWith(snapshotAnswer(null))
    await expect(readDocumentSnapshot(client.gql, draft)).rejects.toThrow(
      DOCUMENT_UNREADABLE,
    )
  })
})
