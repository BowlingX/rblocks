import { Suspense } from 'react'

import { Main } from '@rblocks/core/app'
import { StandaloneAppSkeleton } from '@rblocks/core/internal/app/ui/app-skeleton/standalone-app-skeleton.jsx'
import { McpApp as McpAppShell } from '@rblocks/mcp/app'
import { NativeBridge as NativeBridgePage } from '@rblocks/native-bridge/session'
import { renderToStaticMarkup } from 'react-dom/server'
import { prerenderToNodeStream } from 'react-dom/static'
import { describe, expect, it, vi } from 'vitest'

import { resolve } from '../__fixtures__/app.js'
import { Editor } from './editor.js'
import { createClient } from './index.js'
import { McpApp } from './mcp-app.js'
import { NativeBridge } from './native-bridge.js'

vi.mock('@rblocks/core/app', () => ({ Main: vi.fn(() => null) }))
vi.mock('@rblocks/mcp/app', () => ({ McpApp: vi.fn(() => null) }))
vi.mock('@rblocks/mcp/web', () => ({ WebMcpServer: vi.fn(() => null) }))
vi.mock('@rblocks/native-bridge/session', () => ({
  NativeBridge: vi.fn(() => null),
}))

const registry = {}
const editorProps = {
  baseURL: 'http://localhost:9005',
  resolve,
  lookupUrl: '/api/rblocks/lookup',
  serviceWorker: { url: '/sw.js', scope: '/rblocks/editor', enabled: false },
}
const nativeProps = {
  baseURL: 'http://localhost:9005',
  resolve,
  lookupUrl: '/api/rblocks/lookup',
  schemaRevision: 'v1:abc',
}
const previewProps = {
  resolve,
  editorPath: '/rblocks/editor',
  verifyUrl: '/api/rblocks/mcp-app/verify',
}

describe('createClient', () => {
  it('binds the registries into the editor and preview components', () => {
    const client = createClient({
      componentRegistry: registry,
      webMcp: false,
    })
    const editor = client.Editor(editorProps)
    expect(editor.type).toBe(Suspense)
    expect(editor.props.children.props).toMatchObject({
      ...editorProps,
      componentRegistry: registry,
    })
    const mcpApp = client.McpApp(previewProps)
    expect(mcpApp.type).toBe(Suspense)
    expect(mcpApp.props.children.props).toMatchObject({
      ...previewProps,
      componentRegistry: registry,
    })
  })

  it('shows the app skeleton while the editor loads', () => {
    const client = createClient({ componentRegistry: registry })
    const { fallback } = client.Editor(editorProps).props
    expect(fallback.type).toBe(StandaloneAppSkeleton)
    expect(renderToStaticMarkup(fallback)).toContain('Loading…')
    expect(client.McpApp(previewProps).props.fallback).toBeNull()
  })

  it('resolves the lazy boundary to the editor', async () => {
    vi.mocked(Main).mockClear()
    const client = createClient({ componentRegistry: registry })
    await prerenderToNodeStream(client.Editor(editorProps))
    expect(vi.mocked(Main).mock.calls[0]?.[0]).toMatchObject({
      lookupUrl: editorProps.lookupUrl,
      componentRegistry: registry,
    })
  })

  it('renders Main with the WebMCP server', () => {
    renderToStaticMarkup(
      <Editor {...editorProps} componentRegistry={registry} />,
    )
    const props = vi.mocked(Main).mock.calls[0]?.[0]
    expect(props?.serviceWorker).toEqual(editorProps.serviceWorker)
    expect(props?.lookupUrl).toBe(editorProps.lookupUrl)
    expect(props?.children).not.toBeNull()
    renderToStaticMarkup(
      <Editor {...editorProps} componentRegistry={registry} webMcp={false} />,
    )
    expect(vi.mocked(Main).mock.calls[1]?.[0].children).toBeNull()
  })

  it('renders the preview app with the editor and verify locations', () => {
    renderToStaticMarkup(
      <McpApp {...previewProps} componentRegistry={registry} />,
    )
    expect(vi.mocked(McpAppShell).mock.calls[0]?.[0]).toMatchObject({
      editorUrl: '/rblocks/editor',
      verifyUrl: previewProps.verifyUrl,
      registry,
    })
  })

  it('hands the preview app the collections and document types its list fields read', () => {
    vi.mocked(McpAppShell).mockClear()
    const collections = {}
    const documentTypeRegistry = {}
    renderToStaticMarkup(
      <McpApp
        {...previewProps}
        componentRegistry={registry}
        collections={collections}
        documentTypeRegistry={documentTypeRegistry}
      />,
    )
    const props = vi.mocked(McpAppShell).mock.calls[0]?.[0]
    expect(props?.collections).toBe(collections)
    expect(props?.documentTypeRegistry).toBe(documentTypeRegistry)
  })

  it('resolves the lazy boundary to the preview app', async () => {
    vi.mocked(McpAppShell).mockClear()
    const client = createClient({ componentRegistry: registry })
    await prerenderToNodeStream(client.McpApp(previewProps))
    expect(vi.mocked(McpAppShell).mock.calls[0]?.[0]).toMatchObject({
      verifyUrl: previewProps.verifyUrl,
      registry,
    })
  })

  it('renders the native page with the backend, lookup route and registries', () => {
    const collections = {}
    renderToStaticMarkup(
      <NativeBridge
        {...nativeProps}
        componentRegistry={registry}
        collections={collections}
      />,
    )
    expect(vi.mocked(NativeBridgePage).mock.calls[0]?.[0]).toMatchObject({
      ...nativeProps,
      componentRegistry: registry,
      collections,
    })
  })

  it('resolves the lazy boundary to the native page', async () => {
    vi.mocked(NativeBridgePage).mockClear()
    const client = createClient({ componentRegistry: registry })
    await prerenderToNodeStream(client.NativeBridge(nativeProps))
    expect(vi.mocked(NativeBridgePage).mock.calls[0]?.[0]).toMatchObject({
      lookupUrl: nativeProps.lookupUrl,
      componentRegistry: registry,
    })
  })
})
