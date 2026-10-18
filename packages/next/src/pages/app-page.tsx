import type { ComponentType } from 'react'
import { Suspense } from 'react'

import type { ServiceWorkerOptions } from '@rblocks/core/app'
import type { NamedResolver, ResolveAction } from '@rblocks/core/cms'
import type { PreviewLaunchOptions } from '@rblocks/core/preview'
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

import type { App } from '../define.js'

import { SEGMENTS } from '../paths.js'

export interface EditorProps {
  baseURL: string
  resolve: ResolveAction
  /** Path of the app's lookup route, requested from the editor's origin. */
  lookupUrl: string
  serviceWorker: ServiceWorkerOptions
  preview?: PreviewLaunchOptions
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

const EDITOR_LOCAL_RESOLVERS: NamedResolver[] = [
  ASSET_RESOLVER_NAME,
  COLLECTION_RESOLVER_NAME,
  DOCUMENTS_RESOLVER_NAME,
].map((name) => ({
  name,
  adapter: () => Promise.reject(new Error(`"${name}" resolves in the editor`)),
}))

/** The editor resolves built-in fields with its own session; only app resolvers go through the public action. */
function editorResolve(resolve: ResolveAction): ResolveAction {
  return async (requests) => {
    'use server'
    return await composeResolveAction(resolve, EDITOR_LOCAL_RESOLVERS)(requests)
  }
}

/** The preview has no session, so a caller cannot lift or move a watermark through it. */
function mcpAppResolve(resolve: ResolveAction): ResolveAction {
  return async (requests) => {
    'use server'
    return await resolve(
      requests.map((request) => withoutWatermarkOverrides(request)),
    )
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
    // oxlint-disable-next-line react-perf/jsx-no-new-object-as-prop -- Created in a server component and serialized once for the editor.
    const preview = app.preview
      ? { url: new URL(app.paths.preview, app.env.BLOCKS_SELF_URL).href }
      : undefined
    return (
      <Editor
        baseURL={app.env.BLOCKS_BASE_URL}
        resolve={editorResolve(app.resolve)}
        lookupUrl={app.paths.lookup}
        serviceWorker={app.serviceWorker}
        preview={preview}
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

const NOINDEX = { index: false, follow: false }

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
