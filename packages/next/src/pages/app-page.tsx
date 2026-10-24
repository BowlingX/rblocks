import type { ComponentType } from 'react'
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

export interface AppPageParams {
  params: Promise<{ rblocks?: string[] }>
}

export interface AppPageProps extends AppPageParams {
  app: App
  editor: ComponentType<EditorProps>
  mcpApp: ComponentType<McpAppProps>
}

const EDITOR = SEGMENTS.editor
const MCP_APP = SEGMENTS.mcpApp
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

async function Dispatch({
  app,
  editor: Editor,
  mcpApp: McpApp,
  params,
}: AppPageProps) {
  const [segment, nested] = await segmentsOf(params)
  // Answered before the editor exists: the popup closes without booting a
  // session, Apollo or the message catalogs.
  if (segment === EDITOR && nested === REAUTH) return <ReauthPopupCallback />
  if (segment === EDITOR) {
    await connection()
    return (
      <Editor
        baseURL={app.env.BLOCKS_BASE_URL}
        resolve={editorResolve(app.resolve)}
        lookupUrl={app.paths.lookup}
        serviceWorker={app.serviceWorker}
        previewUrl={
          app.preview
            ? new URL(app.paths.preview, app.env.BLOCKS_SELF_URL).href
            : undefined
        }
      />
    )
  }
  if (segment === MCP_APP) {
    return (
      <McpApp
        resolve={mcpAppResolve(app.resolve)}
        editorPath={app.paths.editor}
        verifyUrl={app.paths.mcpAppVerify}
      />
    )
  }
  notFound()
}

export function AppPage(props: AppPageProps) {
  return (
    <Suspense fallback={null}>
      <Dispatch {...props} />
    </Suspense>
  )
}

export function appPageMetadata(app: App) {
  return async ({ params }: AppPageParams): Promise<Metadata> => {
    const [segment, nested] = await segmentsOf(params)
    if (segment === EDITOR && nested === REAUTH) {
      return { title: 'Signing in', robots: NOINDEX }
    }
    if (segment === EDITOR) {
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
    if (segment === MCP_APP) return { title: 'Preview', robots: NOINDEX }
    return {}
  }
}

export function appPageStaticParams() {
  return [
    { rblocks: [EDITOR] },
    { rblocks: [EDITOR, REAUTH] },
    { rblocks: [MCP_APP] },
  ]
}
