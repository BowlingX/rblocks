import type { ResolveAction } from '@rblocks/core/cms'

import { ASSET_RESOLVER_NAME } from '@rblocks/core/fields'
import { COLLECTION_RESOLVER_NAME } from '@rblocks/core/schema'
import { connection } from 'next/server'
import { renderToReadableStream } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { EditorProps, McpAppProps, NativeBridgeProps } from './app-page.js'

import { defineTestApp } from '../__fixtures__/app.js'
import { AppPage, appPageMetadata, appPageStaticParams } from './app-page.js'

vi.mock('next/server', () => ({ connection: vi.fn(() => Promise.resolve()) }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))

const appResolve = vi.fn<ResolveAction>(async (requests) =>
  requests.map(() => ({ data: ['app'] })),
)
const site = defineTestApp({ resolve: appResolve })
const Editor = vi.fn((props: EditorProps) => (
  <div
    data-editor={props.serviceWorker.scope}
    data-sw={String(props.serviceWorker.enabled)}
    data-lookup={props.lookupUrl}
  />
))
const McpApp = vi.fn((props: McpAppProps) => (
  <div data-verify={props.verifyUrl} data-editor={props.editorPath} />
))
const NativeBridge = vi.fn((props: NativeBridgeProps) => (
  <div data-native={props.baseURL} data-lookup={props.lookupUrl} />
))

async function render(segments?: string[]) {
  const stream = await renderToReadableStream(
    <AppPage
      app={site}
      editor={Editor}
      mcpApp={McpApp}
      nativeBridge={NativeBridge}
      params={Promise.resolve({ rblocks: segments })}
    />,
    { onError: () => {} },
  )
  await stream.allReady
  return new Response(stream).text()
}

describe('AppPage', () => {
  it('renders the editor behind a connection', async () => {
    const html = await render(['editor'])
    expect(html).toContain('data-editor="/rblocks/editor"')
    expect(html).toContain('data-sw="false"')
    expect(html).toContain('data-lookup="/api/rblocks/lookup"')
    expect(connection).toHaveBeenCalled()
  })

  it('resolves built-in fields in the editor and forwards only app resolvers', async () => {
    await render(['editor'])
    const weather = { resolver: 'weather', inputs: ['berlin'] }
    const responses = await Editor.mock.lastCall![0].resolve([
      { resolver: ASSET_RESOLVER_NAME, inputs: [] },
      weather,
    ])
    expect(appResolve).toHaveBeenLastCalledWith([weather])
    expect(responses).toEqual([
      { error: `"${ASSET_RESOLVER_NAME}" resolves in the editor` },
      { data: ['app'] },
    ])
  })

  it('drops watermark overrides before the preview resolves assets', async () => {
    await render(['mcp-app'])
    const marker = { id: 'a' }
    await McpApp.mock.lastCall![0].resolve([
      {
        resolver: ASSET_RESOLVER_NAME,
        inputs: [
          { value: { ...marker, watermark: false, watermarkPosition: 'nw' } },
        ],
      },
    ])
    expect(appResolve).toHaveBeenLastCalledWith([
      { resolver: ASSET_RESOLVER_NAME, inputs: [{ value: marker }] },
    ])
  })

  it('leaves list fields to the preview, which reads them through its host', async () => {
    await render(['mcp-app'])
    const weather = { resolver: 'weather', inputs: ['berlin'] }
    const responses = await McpApp.mock.lastCall![0].resolve([
      { resolver: COLLECTION_RESOLVER_NAME, inputs: [] },
      weather,
    ])
    expect(appResolve).toHaveBeenLastCalledWith([weather])
    expect(responses).toEqual([
      { error: `"${COLLECTION_RESOLVER_NAME}" resolves in the preview` },
      { data: ['app'] },
    ])
  })

  it('renders the MCP preview with its verify URL', async () => {
    const html = await render(['mcp-app'])
    expect(html).toContain('data-verify="/api/rblocks/mcp-app/verify"')
  })

  it('renders the native page behind a connection with the backend and lookup route', async () => {
    vi.mocked(connection).mockClear()
    const html = await render(['native'])
    expect(html).toContain('data-native="http://localhost:9005"')
    expect(html).toContain('data-lookup="/api/rblocks/lookup"')
    expect(connection).toHaveBeenCalled()
  })

  it("gives the native page the site's revision and its preview route", async () => {
    await render(['native'])
    expect(NativeBridge.mock.lastCall![0]).toMatchObject({
      schemaRevision: expect.stringMatching(/^v1:[0-9a-f]{64}$/u),
    })
    expect(NativeBridge.mock.lastCall![0]).toHaveProperty('previewUrl')
  })

  it('resolves built-in fields on the native page with its own session', async () => {
    await render(['native'])
    const weather = { resolver: 'weather', inputs: ['berlin'] }
    const responses = await NativeBridge.mock.lastCall![0].resolve([
      { resolver: ASSET_RESOLVER_NAME, inputs: [] },
      weather,
    ])
    expect(appResolve).toHaveBeenLastCalledWith([weather])
    expect(responses[0]).toEqual({
      error: `"${ASSET_RESOLVER_NAME}" resolves in the editor`,
    })
  })

  it('keeps nested paths with their page', async () => {
    const html = await render(['mcp-app', 'nested'])
    expect(html).toContain('data-verify="/api/rblocks/mcp-app/verify"')
  })

  it('answers the re-authentication popup without the editor', async () => {
    const html = await render(['editor', 'reauth'])
    expect(html).not.toContain('data-editor')
    expect(connection).not.toHaveBeenCalled()
  })

  it('is not found for other segments', async () => {
    const html = await render(['other'])
    expect(html).not.toContain('data-editor')
  })
})

describe('appPageMetadata', () => {
  const metadata = appPageMetadata(site)

  it('marks the editor noindex and adds the manifest only with a service worker', async () => {
    expect(
      await metadata({ params: Promise.resolve({ rblocks: ['editor'] }) }),
    ).toEqual({ title: 'Editor', robots: { index: false, follow: false } })
    const withWorker = appPageMetadata({
      ...site,
      serviceWorker: { ...site.serviceWorker, enabled: true },
    })
    expect(
      await withWorker({ params: Promise.resolve({ rblocks: ['editor'] }) }),
    ).toMatchObject({ manifest: '/rblocks/editor/manifest.webmanifest' })
  })

  it('names the preview, the native page and the popup, and leaves other segments empty', async () => {
    expect(
      await metadata({ params: Promise.resolve({ rblocks: ['mcp-app'] }) }),
    ).toEqual({ title: 'Preview', robots: { index: false, follow: false } })
    expect(
      await metadata({ params: Promise.resolve({ rblocks: ['native'] }) }),
    ).toEqual({ title: 'Editor', robots: { index: false, follow: false } })
    expect(
      await metadata({
        params: Promise.resolve({ rblocks: ['editor', 'reauth'] }),
      }),
    ).toEqual({ title: 'Signing in', robots: { index: false, follow: false } })
    expect(await metadata({ params: Promise.resolve({}) })).toEqual({})
  })

  it('lists every page as static params', () => {
    expect(appPageStaticParams()).toEqual([
      { rblocks: ['editor', 'reauth'] },
      { rblocks: ['editor'] },
      { rblocks: ['mcp-app'] },
      { rblocks: ['native'] },
    ])
  })
})
