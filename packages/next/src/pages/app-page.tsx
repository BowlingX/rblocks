import type { ComponentType, ReactNode } from 'react'
import { Suspense } from 'react'

import type { ServiceWorkerOptions } from '@rblocks/core/app'
import type { NamedResolver, ResolveAction } from '@rblocks/core/cms'
import type { Metadata } from 'next'

import { ReauthPopupCallback } from '@rblocks/core/app/auth/sso/reauth-popup-callback.js'
import { composeResolveAction } from '@rblocks/core/cms'
import {
  ASSET_RESOLVER_NAME,
  withoutWatermarkOverrides,
} from '@rblocks/core/fields'
import {
  COLLECTION_RESOLVER_NAME,
  DOCUMENTS_RESOLVER_NAME,
} from '@rblocks/core/schema'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'

import type { App } from '#define.js'

import { NOINDEX } from '#noindex.js'
import { SEGMENTS } from '#paths.js'

export interface EditorProps {
  baseURL: string
  resolve: ResolveAction
  /** Path of the app's lookup route, requested from the editor's origin. */
  lookupUrl: string
  serviceWorker: ServiceWorkerOptions
  previewUrl?: string
}

export interface McpAppProps {
  resolve: ResolveAction
  editorPath: string
  verifyUrl: string
}

/** The native editor's page, signed in through the session handoff. */
export interface NativeBridgeProps {
  baseURL: string
  resolve: ResolveAction
  /** Path of the app's lookup route, requested from the page's origin. */
  lookupUrl: string
}

export interface AppPageParams {
  params: Promise<{ rblocks?: string[] }>
}

export interface AppPageProps extends AppPageParams {
  app: App
  editor: ComponentType<EditorProps>
  mcpApp: ComponentType<McpAppProps>
  nativeBridge: ComponentType<NativeBridgeProps>
}

const EDITOR = SEGMENTS.editor
const MCP_APP = SEGMENTS.mcpApp
const NATIVE = SEGMENTS.native
const REAUTH = SEGMENTS.reauthCallback

const LIST_RESOLVERS = [COLLECTION_RESOLVER_NAME, DOCUMENTS_RESOLVER_NAME]

function resolvedIn(where: string, names: readonly string[]): NamedResolver[] {
  return names.map((name) => ({
    name,
    adapter: () =>
      Promise.reject(new Error(`"${name}" resolves in the ${where}`)),
  }))
}

const EDITOR_LOCAL_RESOLVERS = resolvedIn('editor', [
  ASSET_RESOLVER_NAME,
  ...LIST_RESOLVERS,
])

const MCP_APP_LOCAL_RESOLVERS = resolvedIn('preview', LIST_RESOLVERS)

/** The editor resolves built-in fields with its own session; only app resolvers go through the public action. */
function editorResolve(resolve: ResolveAction): ResolveAction {
  return async (requests) => {
    'use server'
    return await composeResolveAction(resolve, EDITOR_LOCAL_RESOLVERS)(requests)
  }
}

/** The preview reads list fields through its MCP host; assets and app resolvers come here without a session, so a caller cannot lift or move a watermark. */
function mcpAppResolve(resolve: ResolveAction): ResolveAction {
  return async (requests) => {
    'use server'
    return await composeResolveAction(
      resolve,
      MCP_APP_LOCAL_RESOLVERS,
    )(requests.map((request) => withoutWatermarkOverrides(request)))
  }
}

async function segmentsOf(params: AppPageParams['params']) {
  return (await params).rblocks ?? []
}

interface AppPageEntry {
  segments: readonly string[]
  metadata: (app: App) => Metadata
  render: (props: AppPageProps) => ReactNode | Promise<ReactNode>
}

function editorMetadata(app: App): Metadata {
  return {
    title: 'Editor',
    robots: NOINDEX,
    ...(app.serviceWorker.enabled
      ? {
          manifest: app.paths.editorManifest,
          appleWebApp: { capable: true, title: 'Editor' },
        }
      : {}),
  }
}

/** What the signed-in pages share: the backend, app resolvers behind the session, and the lookup route. */
function sessionPageProps(app: App) {
  return {
    baseURL: app.env.BLOCKS_BASE_URL,
    resolve: editorResolve(app.resolve),
    lookupUrl: app.paths.lookup,
  }
}

async function renderEditor({ app, editor: Editor }: AppPageProps) {
  await connection()
  return (
    <Editor
      {...sessionPageProps(app)}
      serviceWorker={app.serviceWorker}
      previewUrl={
        app.preview
          ? new URL(app.paths.preview, app.env.BLOCKS_SELF_URL).href
          : undefined
      }
    />
  )
}

async function renderNativeBridge({
  app,
  nativeBridge: NativeBridge,
}: AppPageProps) {
  await connection()
  return <NativeBridge {...sessionPageProps(app)} />
}

const PAGES: readonly AppPageEntry[] = [
  // Answered before the editor exists: the popup closes without booting a
  // session, Apollo or the message catalogs.
  {
    segments: [EDITOR, REAUTH],
    metadata: () => ({ title: 'Signing in', robots: NOINDEX }),
    render: () => <ReauthPopupCallback />,
  },
  { segments: [EDITOR], metadata: editorMetadata, render: renderEditor },
  {
    segments: [MCP_APP],
    metadata: () => ({ title: 'Preview', robots: NOINDEX }),
    render: ({ app, mcpApp: McpApp }) => (
      <McpApp
        resolve={mcpAppResolve(app.resolve)}
        editorPath={app.paths.editor}
        verifyUrl={app.paths.mcpAppVerify}
      />
    ),
  },
  {
    segments: [NATIVE],
    metadata: () => ({ title: 'Editor', robots: NOINDEX }),
    render: renderNativeBridge,
  },
]

/** The first page whose segments start the requested ones, so nested paths stay with their page. */
function pageAt(segments: readonly string[]) {
  return PAGES.find((page) =>
    page.segments.every((segment, index) => segments[index] === segment),
  )
}

async function Dispatch(props: AppPageProps) {
  const page = pageAt(await segmentsOf(props.params))
  if (!page) notFound()
  return page.render(props)
}

export function AppPage(props: AppPageProps) {
  return (
    <Suspense fallback={null}>
      <Dispatch {...props} />
    </Suspense>
  )
}

export function appPageMetadata(app: App) {
  return async ({ params }: AppPageParams): Promise<Metadata> =>
    pageAt(await segmentsOf(params))?.metadata(app) ?? {}
}

export function appPageStaticParams() {
  return PAGES.map(({ segments }) => ({ rblocks: [...segments] }))
}
