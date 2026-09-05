import type { ComponentType } from 'react'
import { Suspense } from 'react'

import type { ServiceWorkerOptions } from '@rblocks/core/app'
import type { ResolveAction } from '@rblocks/core/cms'
import type { Metadata } from 'next'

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

async function segmentOf(params: AppPageParams['params']) {
  return (await params).rblocks?.[0]
}

async function Dispatch({
  app,
  editor: Editor,
  mcpApp: McpApp,
  params,
}: AppPageProps) {
  const segment = await segmentOf(params)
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
    const segment = await segmentOf(params)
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
  return [{ rblocks: [EDITOR] }, { rblocks: [MCP_APP] }]
}
