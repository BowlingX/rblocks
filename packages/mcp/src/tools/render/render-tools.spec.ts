import { describe, expect, it } from 'vitest'

import { RenderSnapshotQuery, ResolvePageQuery } from '#graphql/operations.js'
import { editContext } from '#tools/__fixtures__/edit-context.js'
import { STAMPS } from '#tools/__fixtures__/stamps.js'
import {
  answer,
  callTool,
  recordingClient,
} from '#tools/__fixtures__/tool-harness.js'

import { registerPreviewComponentTool } from './preview-component.js'
import { registerReadSnapshotTool } from './read-snapshot.js'
import { registerRenderDocumentTool } from './render-document.js'

const editorUrl = 'https://app.example.com/editor'

function renderDocument(
  client: ReturnType<typeof recordingClient>,
  args: Record<string, unknown>,
) {
  return callTool(
    (server) =>
      registerRenderDocumentTool(server, { gql: client.gql, editorUrl }),
    args,
  )
}

const pageRow = answer(ResolvePageQuery, {
  documentTrees: {
    nodes: [
      {
        rowId: 'r1',
        name: 'About',
        ...STAMPS,
        slugPath: 'about',
        type: 'page',
        documentId: 'd1',
        defaultVariant: { rowId: 'v1' },
      },
    ],
  },
})

describe('render_document', () => {
  it('answers a target for the draft and points at the editor preview', async () => {
    const client = recordingClient()
    client.respondWith(pageRow)
    const result = await renderDocument(client, { rowId: 'r1' })
    expect(result.structuredContent).toEqual({
      kind: 'document',
      name: 'About',
      source: 'draft',
      editorUrl: `${editorUrl}#/documents/r1/preview?v=v1`,
      snapshot: {
        kind: 'document',
        documentId: 'd1',
        variantId: 'v1',
        at: null,
      },
    })
    expect(result.content[0]?.text).toContain('Preview of "About" (draft)')
  })

  it('narrows to a node and reads the published mirror at a date', async () => {
    const client = recordingClient()
    client.respondWith(pageRow)
    const result = await renderDocument(client, {
      rowId: 'r1',
      source: 'published',
      at: '2031-01-01T00:00:00Z',
      nodeId: 'n1',
    })
    expect(result.structuredContent).toMatchObject({
      kind: 'node',
      snapshot: { variantId: null, at: '2031-01-01T00:00:00Z', nodeId: 'n1' },
    })
  })

  it('refuses a date for a draft', async () => {
    const client = recordingClient()
    const result = await renderDocument(client, {
      rowId: 'r1',
      at: '2031-01-01T00:00:00Z',
    })
    expect(result.isError).toBe(true)
    expect(client.sent).toEqual([])
  })

  it('tells a folder row apart from a missing one', async () => {
    const client = recordingClient()
    client.respondWith(
      answer(ResolvePageQuery, {
        documentTrees: {
          nodes: [{ rowId: 'f1', name: 'Landing pages', ...STAMPS }],
        },
      }),
    )
    const result = await renderDocument(client, { rowId: 'f1' })
    expect(result.isError).toBe(true)
    expect(result.content[0]?.text).toContain('is a folder')
    expect(result.content[0]?.text).not.toContain('No page tree row')
  })

  it('explains an unknown row', async () => {
    const client = recordingClient()
    client.respondWith(
      answer(ResolvePageQuery, { documentTrees: { nodes: [] } }),
    )
    const result = await renderDocument(client, { rowId: 'nope' })
    expect(result.isError).toBe(true)
    expect(result.content[0]?.text).toContain('No page tree row "nope"')
  })
})

describe('preview_component', () => {
  it('answers a component target named by its label', async () => {
    const { ctx } = editContext()
    const result = await callTool(
      (server) => registerPreviewComponentTool(server, ctx),
      { type: 'hero', props: { title: 'Hi' } },
    )
    expect(result.structuredContent).toEqual({
      kind: 'component',
      name: 'Hero',
      snapshot: { kind: 'component', type: 'hero', props: { title: 'Hi' } },
    })
  })

  it('refuses an unknown type before the app asks for it', async () => {
    const { ctx } = editContext()
    const result = await callTool(
      (server) => registerPreviewComponentTool(server, ctx),
      { type: 'missing' },
    )
    expect(result.isError).toBe(true)
    expect(result.content[0]?.text).toContain('add_component')
  })
})

describe('read_render_snapshot', () => {
  it('reads a document snapshot and keeps the text short', async () => {
    const { ctx, client } = editContext()
    const root = [{ id: 'n1', type: 'hero', props: {}, children: [] }]
    client.respondWith(
      answer(RenderSnapshotQuery, {
        document: { rowId: 'd1', resolvedDocument: { root } },
      }),
    )
    const result = await callTool(
      (server) => registerReadSnapshotTool(server, ctx),
      {
        target: {
          kind: 'document',
          documentId: 'd1',
          variantId: 'v1',
          at: null,
        },
      },
    )
    expect(result.structuredContent).toEqual({ document: { root } })
    expect(result.content[0]?.text).not.toContain('"root"')
  })

  it('builds a component snapshot', async () => {
    const { ctx } = editContext()
    const result = await callTool(
      (server) => registerReadSnapshotTool(server, ctx),
      { target: { kind: 'component', type: 'hero', props: {} } },
    )
    expect(result.structuredContent).toMatchObject({
      document: { root: [{ type: 'hero', props: { title: 'Seeded title' } }] },
    })
  })
})
