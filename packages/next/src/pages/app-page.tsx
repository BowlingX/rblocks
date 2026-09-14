import type { ComponentType } from 'react'
import { Suspense } from 'react'

import type { ServiceWorkerOptions } from '@rblocks/core/app'
import type { ResolveAction } from '@rblocks/core/cms'
import type { Metadata } from 'next'

import { ReauthPopupCallback } from '@rblocks/core/internal/app/auth/sso/reauth-popup-callback.jsx'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'

import type { App } from '../define.js'

import { SEGMENTS } from '../paths.js'

export interface EditorProps {
  baseURL: string
  resolve: ResolveAction
  homeSlug: string
  serviceWorker: ServiceWorkerOptions
}

export interface McpAppProps {
  resolve: ResolveAction
  editorPath: string
  homeSlug: string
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
        resolve={app.resolve}
        homeSlug={app.homeSlug}
        serviceWorker={app.serviceWorker}
      />
    )
  }
  if (segment === MCP_APP) {
    return (
      <McpApp
        resolve={app.resolve}
        editorPath={app.paths.editor}
        homeSlug={app.homeSlug}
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
