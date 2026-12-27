'use client'

import { type ReactNode, Suspense, use, useState } from 'react'

import {
  BackendProviders,
  type ProviderProps,
  splitProviderProps,
  WorkspaceProviders,
} from '@rblocks/core/app'
import {
  OpenDocument,
  useDocumentTarget,
  useOpenDocument,
} from '@rblocks/core/app/document-session'
import { useWorkspaceConfig } from '@rblocks/core/internal/app/workspace-config.jsx'
import { useWorkspaceFieldLabel } from '@rblocks/core/internal/editor/sidebar/use-workspace-field-label.js'
import { useCurrentRoomRefused } from '@rblocks/core/internal/sync/use-current-room-refused.js'
import { FieldLabelContext } from '@rblocks/core/internal/ui/form/json-form/field-label-context.js'
import { Hocuspocus } from '@rblocks/core/sync'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { browser } from 'react-dom'

import type { DocumentField } from '#protocol'

import { BridgeSession } from '#bridge'
import {
  type NativeRouteParams,
  NativeRoutes,
  type PageSurface,
  pageSurface,
} from '#navigation'
import { RemotePresence } from '#presence'
import {
  CanvasSurface,
  RichtextSurface,
  RichtextValueSurface,
  SiteSurface,
} from '#surfaces'
import { DocumentStatusReporter } from '#surfaces/document-status.jsx'
import { NO_HISTORY, type SessionStatus } from '#surfaces/session-status.js'
import { useSitePreview } from '#surfaces/site-preview.js'
import { type BridgeTransport, webkitTransport } from '#transport'
import { NATIVE_PAGE } from '#version.js'

import styles from './native-bridge.module.css'
import { useNativeLanguage } from './native-language.js'
import { useSessionRenewal } from './session-renewal.js'
import { useSessionStatus } from './session-status.js'

export type NativeBridgeProps = ProviderProps & {
  /** Replaces the web view channel to the app, read on mount; e.g. a memory transport in tests. */
  transport?: BridgeTransport
  /** The revision of the site's code the site page reports. */
  schemaRevision?: string | null
}

function OpenedDocument({
  session,
  richtext,
}: {
  session: SessionStatus
  richtext: DocumentField | null
}) {
  const { doc, externalDataStore, ready } = useOpenDocument()
  const refused = useCurrentRoomRefused()
  const { componentRegistry, documentTypeRegistry, lookup } =
    useWorkspaceConfig()
  const fieldLabel = useWorkspaceFieldLabel()
  if (!doc || !ready) {
    return (
      <DocumentStatusReporter
        session={session}
        history={NO_HISTORY}
        refused={refused}
      />
    )
  }
  return (
    <FieldLabelContext value={fieldLabel}>
      {richtext ? (
        <RichtextSurface
          key={doc.ydoc.guid}
          doc={doc}
          documentTypes={documentTypeRegistry}
          field={richtext}
          session={session}
        />
      ) : (
        <CanvasSurface
          key={doc.ydoc.guid}
          doc={doc}
          registry={componentRegistry}
          documentTypes={documentTypeRegistry}
          externalDataStore={externalDataStore}
          lookups={lookup}
          session={session}
        />
      )}
    </FieldLabelContext>
  )
}

function NativeDocument({ params }: { params: NativeRouteParams }) {
  const state = useDocumentTarget(params)
  const session = useSessionStatus(state)
  return (
    <OpenDocument target={state.target}>
      <RemotePresence group={params.group}>
        <OpenedDocument session={session} richtext={params.richtext} />
      </RemotePresence>
    </OpenDocument>
  )
}

function renderDocument(params: NativeRouteParams) {
  return <NativeDocument params={params} />
}

function NativeSite({ revision }: { revision: string | null }) {
  const {
    componentRegistry,
    collections,
    documentTypeRegistry,
    assetMetadataSchema,
    lookup,
  } = useWorkspaceConfig()
  const fieldLabel = useWorkspaceFieldLabel()
  const preview = useSitePreview()
  return (
    <FieldLabelContext value={fieldLabel}>
      <SiteSurface
        registry={componentRegistry}
        collections={collections}
        documentTypes={documentTypeRegistry}
        assetMetadataSchema={assetMetadataSchema}
        lookups={lookup}
        preview={preview}
        revision={revision}
      />
    </FieldLabelContext>
  )
}

function NativeValues() {
  const { collections, documentTypeRegistry } = useWorkspaceConfig()
  return (
    <RichtextValueSurface
      collections={collections}
      documentTypes={documentTypeRegistry}
    />
  )
}

/** Whether each surface edits an open document. */
const OPENS_DOCUMENT: Record<PageSurface, boolean> = {
  canvas: true,
  richtext: true,
  site: false,
  richtextValue: false,
}

function NativeSurface({
  surface,
  schemaRevision,
}: {
  surface: PageSurface
  schemaRevision: string | null
}) {
  switch (surface) {
    case 'site':
      return <NativeSite revision={schemaRevision} />
    case 'richtextValue':
      return <NativeValues />
    default:
      return (
        <Hocuspocus>
          <NativeRoutes>{renderDocument}</NativeRoutes>
        </Hocuspocus>
      )
  }
}

function NativeWorkspace({
  providers,
  children,
}: {
  providers: ProviderProps
  children: ReactNode
}) {
  useSessionRenewal()
  const { backend, workspace } = splitProviderProps(providers)
  return (
    <BackendProviders {...backend}>
      <ThemeProvider>
        <WorkspaceProviders {...workspace} language={useNativeLanguage()}>
          {children}
        </WorkspaceProviders>
      </ThemeProvider>
    </BackendProviders>
  )
}

function NativeBridgePage({
  transport,
  schemaRevision = null,
  ...providers
}: NativeBridgeProps) {
  use(browser())
  const [channel] = useState(() => transport ?? webkitTransport())
  const [surface] = useState(() => pageSurface(window.location.search))
  if (!channel) return null
  return (
    <BridgeSession
      transport={channel}
      surface={surface}
      navigable={OPENS_DOCUMENT[surface] && NATIVE_PAGE.navigable}
    >
      <NativeWorkspace providers={providers}>
        <NativeSurface surface={surface} schemaRevision={schemaRevision} />
      </NativeWorkspace>
    </BridgeSession>
  )
}

/**
 * The page the native rblocks app shows in its web view: signs in with the
 * session the app handed off, opens the document its URL names, or a page
 * without a document for `?surface=site` and `?surface=richtextValue`, and
 * talks to the app over the native bridge. Opens the routes native asks for
 * in place, keeping the session, the sign-in and the connection. Keeps the page's html
 * and body transparent, so native's backdrop shows through the web view.
 * Renders nothing outside the app.
 */
export function NativeBridge(props: NativeBridgeProps) {
  return (
    <div className={styles['page']}>
      <Suspense fallback={null}>
        <NativeBridgePage {...props} />
      </Suspense>
    </div>
  )
}
