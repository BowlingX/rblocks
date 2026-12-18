import { expect, it } from 'vitest'

import { RenderSnapshotQuery, ResolvePageQuery } from '#graphql/operations.js'
import {
  CAPTURE_PENDING,
  CAPTURE_UNCLAIMED,
  type CaptureStore,
  createMemoryCaptureStore,
} from '#stores/capture-store.js'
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
import {
  registerClaimScreenshotTool,
  registerSubmitScreenshotTool,
} from './submit-screenshot.js'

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

it('render_document: answers a target for the draft and points at the editor preview', async () => {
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
      context: { at: null, variants: ['v1'] },
      published: false,
      publishedSymbols: false,
    },
    origin: { rowId: 'r1', tree: 'page', source: 'draft', at: null },
  })
  expect(result.content[0]?.text).toContain('Preview of "About" (draft)')
})

it('render_document: narrows to a node and reads the published mirror at a date', async () => {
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
    snapshot: {
      context: { at: '2031-01-01T00:00:00Z' },
      published: true,
      nodeId: 'n1',
    },
  })
})

it('render_document: accepts a zoned date', async () => {
  const client = recordingClient()
  client.respondWith(aboutPageRow())
  const result = await renderDocument(client, {
    rowId: 'r1',
    source: 'published',
    at: '2031-01-01T00:00:00+01:00',
  })
  expect(result.structuredContent).toMatchObject({
    snapshot: { context: { at: '2031-01-01T00:00:00+01:00' } },
  })
})

it('render_document: refuses a date for a draft', async () => {
  const client = recordingClient()
  const result = await renderDocument(client, {
    rowId: 'r1',
    at: '2031-01-01T00:00:00Z',
  })
  expect(result.isError).toBe(true)
  expect(client.sent).toEqual([])
})

it('render_document: tells a folder row apart from a missing one', async () => {
  const client = recordingClient()
  client.respondWith(
    answer(ResolvePageQuery, {
      documentTrees: {
        nodes: [
          {
            __typename: 'DocumentFolder',
            rowId: 'f1',
            name: 'Landing pages',
            ...STAMPS,
          },
        ],
      },
    }),
  )
  const result = await renderDocument(client, { rowId: 'f1' })
  expect(result.isError).toBe(true)
  expect(result.content[0]?.text).toContain('is a folder')
  expect(result.content[0]?.text).not.toContain('No page tree row')
})

it('render_document: explains an unknown row', async () => {
  const client = recordingClient()
  client.respondWith(noPageRow())
  const result = await renderDocument(client, { rowId: 'nope' })
  expect(result.isError).toBe(true)
  expect(result.content[0]?.text).toContain('No page tree row "nope"')
})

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

it('refresh_render_target: re-resolves the row and answers with the document in one call', async () => {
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

it('refresh_render_target: answers null for a row that is gone, so the app keeps its target', async () => {
  const client = recordingClient()
  client.respondWith(noPageRow())
  const result = await refreshTarget(client)
  expect(result.isError).toBeFalsy()
  expect(result.structuredContent).toEqual({ render: null })
})

it('preview_component: answers a component target named by its label', async () => {
  const { deps } = snapshotDeps()
  const result = await callTool(
    (server) => registerPreviewComponentTool(server, deps, editorUrl),
    { type: 'hero', props: { title: 'Hi' } },
  )
  expect(result.structuredContent).toEqual({
    kind: 'component',
    name: 'Hero',
    snapshot: { kind: 'component', type: 'hero', props: { title: 'Hi' } },
  })
  expect(result.content[0]?.text).toContain(editorUrl)
})

it('preview_component: refuses an unknown type before the app asks for it', async () => {
  const { deps } = snapshotDeps()
  const result = await callTool(
    (server) => registerPreviewComponentTool(server, deps, editorUrl),
    { type: 'missing' },
  )
  expect(result.isError).toBe(true)
  expect(result.content[0]?.text).toMatch(/^Nothing to preview\. /u)
})

it('read_render_snapshot: reads a document snapshot and keeps the text short', async () => {
  const { deps, client } = snapshotDeps()
  const root = [{ id: 'n1', type: 'hero', props: {}, children: [] }]
  client.respondWith(
    answer(RenderSnapshotQuery, {
      document: { rowId: 'd1', deletedAt: null, resolvedDocument: { root } },
    }),
  )
  const result = await callTool(
    (server) => registerReadSnapshotTool(server, deps),
    {
      target: {
        kind: 'document',
        documentId: 'd1',
        context: { variants: ['v1'] },
        published: false,
      },
    },
  )
  expect(result.structuredContent).toEqual({
    document: { root },
    deleted: false,
  })
  expect(result.content[0]?.text).not.toContain('"root"')
})

it('read_render_snapshot: builds a component snapshot', async () => {
  const { deps } = snapshotDeps()
  const result = await callTool(
    (server) => registerReadSnapshotTool(server, deps),
    { target: { kind: 'component', type: 'hero', props: {} } },
  )
  expect(result.structuredContent).toMatchObject({
    document: { root: [{ type: 'hero', props: { title: 'Seeded title' } }] },
  })
})

const access = {
  captures: createMemoryCaptureStore(),
  captureOwner: { id: 'client:user', quota: 'user' },
}

function screenshot(args: Record<string, unknown>) {
  const { deps } = snapshotDeps()
  return callTool(
    (server) =>
      registerScreenshotPreviewTool(server, { ...deps, ...access, editorUrl }),
    args,
  )
}

it('screenshot_preview: opens a capture that read_preview_screenshot returns as an image', async () => {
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
  await callTool((server) => registerSubmitScreenshotTool(server, access), {
    captureId,
    image,
  })
  const read = await callTool(
    (server) => registerReadScreenshotTool(server, access),
    { captureId },
  )
  expect(read.content).toEqual([
    { type: 'image', data: image.data, mimeType: 'image/png' },
    { type: 'text', text: '1024×4096 px, cropped at the bottom.' },
  ])
})

it('read_preview_screenshot: waits once more for a view to show up before giving the capture up', async () => {
  const read = async (
    ...waits: Awaited<ReturnType<CaptureStore['wait']>>[]
  ) => {
    const captures = {
      ...access.captures,
      wait: async () => waits.shift() ?? null,
    }
    const result = await callTool(
      (server) => registerReadScreenshotTool(server, { ...access, captures }),
      { captureId: 'c1' },
    )
    return result.content[0]?.text
  }

  expect(await read(CAPTURE_UNCLAIMED, CAPTURE_UNCLAIMED)).toContain(
    'Calling again will not help',
  )
  expect(await read(CAPTURE_UNCLAIMED, CAPTURE_PENDING)).toContain(
    'call again to keep waiting',
  )
  expect(await read(CAPTURE_PENDING)).toContain('call again to keep waiting')
})

it('claim_preview_screenshot: marks the capture as picked up by a view', async () => {
  const captureId = await access.captures.open(access.captureOwner)
  const claim = (id: string) =>
    callTool((server) => registerClaimScreenshotTool(server, access), {
      captureId: id,
    })

  expect((await claim(captureId)).isError).toBeUndefined()
  expect((await claim('unknown')).isError).toBe(true)
  await expect(
    access.captures.wait(access.captureOwner, captureId, 1),
  ).resolves.toBe(CAPTURE_PENDING)
})

it('screenshot_preview: refuses a call naming both targets', async () => {
  const result = await screenshot({
    component: { type: 'hero' },
    document: { rowId: 'r1' },
  })
  expect(result.content[0]?.text).toContain('exactly one')
})
