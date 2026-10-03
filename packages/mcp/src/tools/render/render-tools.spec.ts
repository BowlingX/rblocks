import { describe, expect, it } from 'vitest'

import { RenderSnapshotQuery, ResolvePageQuery } from '#graphql/operations.js'
import { editContext } from '#tools/__fixtures__/edit-context.js'
import { aboutPageRow, noPageRow } from '#tools/__fixtures__/rows.js'
import { STAMPS } from '#tools/__fixtures__/stamps.js'
import {
  answer,
  callTool,
  recordingClient,
} from '#tools/__fixtures__/tool-harness.js'

import { registerPreviewComponentTool } from './preview-component.js'
import { registerReadScreenshotTool } from './read-screenshot.js'
import { registerReadSnapshotTool } from './read-snapshot.js'
import { registerRefreshTargetTool } from './refresh-target.js'
import { registerRenderDocumentTool } from './render-document.js'
import { registerScreenshotPreviewTool } from './screenshot-preview.js'
import { registerSubmitScreenshotTool } from './submit-screenshot.js'

const editorUrl = 'https://app.example.com/editor'

function snapshotDeps() {
  const { ctx, client } = editContext()
  return { client, deps: { ...ctx, snapshotScope: 'spec' } }
}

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

describe('render_document', () => {
  it('answers a target for the draft and points at the editor preview', async () => {
    const client = recordingClient()
    client.respondWith(aboutPageRow())
    const result = await renderDocument(client, { rowId: 'r1' })
    expect(result.structuredContent).toEqual({
      kind: 'document',
      name: 'About',
      editorUrl: `${editorUrl}#/documents/r1/preview?v=v1`,
      snapshot: {
        kind: 'document',
        documentId: 'd1',
        variantId: 'v1',
        at: null,
        publishedSymbols: false,
      },
      origin: { rowId: 'r1', tree: 'page', source: 'draft', at: null },
    })
    expect(result.content[0]?.text).toContain('Preview of "About" (draft)')
  })

  it('narrows to a node and reads the published mirror at a date', async () => {
    const client = recordingClient()
    client.respondWith(aboutPageRow())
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

  it('accepts a zoned date', async () => {
    const client = recordingClient()
    client.respondWith(aboutPageRow())
    const result = await renderDocument(client, {
      rowId: 'r1',
      source: 'published',
      at: '2031-01-01T00:00:00+01:00',
    })
    expect(result.structuredContent).toMatchObject({
      snapshot: { at: '2031-01-01T00:00:00+01:00' },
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
    client.respondWith(noPageRow())
    const result = await renderDocument(client, { rowId: 'nope' })
    expect(result.isError).toBe(true)
    expect(result.content[0]?.text).toContain('No page tree row "nope"')
  })
})

describe('refresh_render_target', () => {
  const origin = {
    rowId: 'r1',
    tree: 'page' as const,
    source: 'draft' as const,
    at: null,
  }

  function refreshTarget(client: ReturnType<typeof recordingClient>) {
    return callTool(
      (server) =>
        registerRefreshTargetTool(server, { gql: client.gql, editorUrl }),
      { origin },
    )
  }

  it('re-resolves the row and answers with the document in one call', async () => {
    const client = recordingClient()
    const root = [{ id: 'n1', type: 'hero', props: {}, children: [] }]
    client.queue(
      aboutPageRow('About us'),
      answer(RenderSnapshotQuery, {
        document: { rowId: 'd1', deletedAt: null, resolvedDocument: { root } },
      }),
    )
    const result = await refreshTarget(client)
    expect(result.structuredContent).toMatchObject({
      render: {
        target: { name: 'About us', origin },
        document: { root },
        deleted: false,
      },
    })
  })

  it('answers null for a row that is gone, so the app keeps its target', async () => {
    const client = recordingClient()
    client.respondWith(noPageRow())
    const result = await refreshTarget(client)
    expect(result.isError).toBeFalsy()
    expect(result.structuredContent).toEqual({ render: null })
  })
})

describe('preview_component', () => {
  it('answers a component target named by its label', async () => {
    const { deps } = snapshotDeps()
    const result = await callTool(
      (server) => registerPreviewComponentTool(server, deps),
      { type: 'hero', props: { title: 'Hi' } },
    )
    expect(result.structuredContent).toEqual({
      kind: 'component',
      name: 'Hero',
      snapshot: { kind: 'component', type: 'hero', props: { title: 'Hi' } },
    })
  })

  it('refuses an unknown type before the app asks for it', async () => {
    const { deps } = snapshotDeps()
    const result = await callTool(
      (server) => registerPreviewComponentTool(server, deps),
      { type: 'missing' },
    )
    expect(result.isError).toBe(true)
    expect(result.content[0]?.text).toContain('add_component')
  })
})

describe('read_render_snapshot', () => {
  it('reads a document snapshot and keeps the text short', async () => {
    const { deps, client } = snapshotDeps()
    const root = [{ id: 'n1', type: 'hero', props: {}, children: [] }]
    client.respondWith(
      answer(RenderSnapshotQuery, {
        document: { rowId: 'd1', resolvedDocument: { root } },
      }),
    )
    const result = await callTool(
      (server) => registerReadSnapshotTool(server, deps),
      {
        target: {
          kind: 'document',
          documentId: 'd1',
          variantId: 'v1',
          at: null,
        },
      },
    )
    expect(result.structuredContent).toEqual({
      document: { root },
      deleted: false,
    })
    expect(result.content[0]?.text).not.toContain('"root"')
  })

  it('builds a component snapshot', async () => {
    const { deps } = snapshotDeps()
    const result = await callTool(
      (server) => registerReadSnapshotTool(server, deps),
      { target: { kind: 'component', type: 'hero', props: {} } },
    )
    expect(result.structuredContent).toMatchObject({
      document: { root: [{ type: 'hero', props: { title: 'Seeded title' } }] },
    })
  })
})

describe('screenshot_preview', () => {
  const owner = 'client:user'

  function screenshot(args: Record<string, unknown>) {
    const { deps } = snapshotDeps()
    return callTool(
      (server) =>
        registerScreenshotPreviewTool(server, {
          ...deps,
          editorUrl,
          captureOwner: owner,
        }),
      args,
    )
  }

  it('opens a capture that read_preview_screenshot returns as an image', async () => {
    const shot = await screenshot({
      component: { type: 'hero' },
      viewport: 'mobile',
    })
    expect(shot.structuredContent).toMatchObject({
      kind: 'component',
      name: 'Hero',
      capture: { id: expect.any(String), viewport: 'mobile' },
    })
    const captureId = (shot.structuredContent as { capture: { id: string } })
      .capture.id
    const image = {
      data: 'iVBORw0KGgo=',
      mimeType: 'image/png',
      width: 1024,
      height: 4096,
      cropped: true,
    }
    await callTool((server) => registerSubmitScreenshotTool(server, owner), {
      captureId,
      image,
    })
    const read = await callTool(
      (server) => registerReadScreenshotTool(server, owner),
      { captureId },
    )
    expect(read.content).toEqual([
      { type: 'image', data: image.data, mimeType: 'image/png' },
      { type: 'text', text: '1024×4096 px, cropped at the bottom.' },
    ])
  })

  it('refuses a call naming both targets', async () => {
    const result = await screenshot({
      component: { type: 'hero' },
      document: { rowId: 'r1' },
    })
    expect(result.content[0]?.text).toContain('exactly one')
  })
})
