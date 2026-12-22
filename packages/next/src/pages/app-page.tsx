import type { ComponentType, ReactNode } from 'react'
import { Suspense } from 'react'

import type { ServiceWorkerOptions } from '@rblocks/core/app'
import type { NamedResolver, ResolveAction } from '@rblocks/core/cms'
import type { Metadata } from 'next'

import { ReauthPopupCallback } from '@rblocks/core/app/auth/sso/reauth-popup-callback.js'
import { composeResolveAction } from '@rblocks/core/cms'
import { ASSET_RESOLVER_NAME } from '@rblocks/core/fields'
import {
  COLLECTION_RESOLVER_NAME,
  DOCUMENTS_RESOLVER_NAME,
} from '@rblocks/core/schema'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'

import type { App } from '#define.js'

import { NOINDEX } from '#noindex.js'
import { SEGMENTS } from '#paths.js'
import { siteRevision } from '#site-revision.js'

interface SessionPageProps {
  baseURL: string
  resolve: ResolveAction
  /** Path of the app's lookup route, requested from the page's origin. */
  lookupUrl: string
  previewUrl?: string
}

/** The native editor's page, signed in through the session handoff. */
export interface NativeBridgeProps extends SessionPageProps {
  /** The site's revision, which the native site page reports. */
  schemaRevision: string
}

export interface EditorProps extends SessionPageProps {
  serviceWorker: ServiceWorkerOptions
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
  nativeBridge: ComponentType<NativeBridgeProps>
}

const EDITOR = SEGMENTS.editor
const MCP_APP = SEGMENTS.mcpApp
const NATIVE = SEGMENTS.native
const REAUTH = SEGMENTS.reauthCallback

const BUILT_IN_RESOLVERS = [
  ASSET_RESOLVER_NAME,
  COLLECTION_RESOLVER_NAME,
  DOCUMENTS_RESOLVER_NAME,
]

function builtInsResolvedIn(where: string): NamedResolver[] {
  return BUILT_IN_RESOLVERS.map((name) => ({
    name,
    adapter: () =>
      Promise.reject(new Error(`"${name}" resolves in the ${where}`)),
  }))
}

/** `where` resolves built-in fields with the caller's own session; only app resolvers go through this public action. */
function appResolversOnly(
  resolve: ResolveAction,
  where: 'editor' | 'preview',
): ResolveAction {
  return async (requests) => {
    'use server'
    return await composeResolveAction(
      resolve,
      builtInsResolvedIn(where),
    )(requests)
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

function sessionPageProps(app: App): SessionPageProps {
  return {
    baseURL: app.env.BLOCKS_BASE_URL,
    resolve: appResolversOnly(app.resolve, 'editor'),
    lookupUrl: app.paths.lookup,
    previewUrl: app.preview
      ? new URL(app.paths.preview, app.env.BLOCKS_SELF_URL).href
      : undefined,
  }
}

async function renderEditor({ app, editor: Editor }: AppPageProps) {
  await connection()
  return <Editor {...sessionPageProps(app)} serviceWorker={app.serviceWorker} />
}

async function renderNativeBridge({
  app,
  nativeBridge: NativeBridge,
}: AppPageProps) {
  await connection()
  return (
    <NativeBridge {...sessionPageProps(app)} schemaRevision={siteRevision()} />
  )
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
        resolve={appResolversOnly(app.resolve, 'preview')}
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
