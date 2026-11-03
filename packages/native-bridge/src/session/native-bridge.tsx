'use client'

import { Suspense, use, useState } from 'react'

import {
  BackendProviders,
  type BackendProvidersProps,
  WorkspaceProviders,
  type WorkspaceProvidersProps,
} from '@rblocks/core/app'
import {
  OpenDocument,
  useDocumentTarget,
  useOpenDocument,
} from '@rblocks/core/app/document-session'
import { useWorkspaceConfig } from '@rblocks/core/internal/app/workspace-config.jsx'
import { Hocuspocus } from '@rblocks/core/sync'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { browser } from 'react-dom'

import { BridgeSession } from '#bridge'
import { RemotePresence } from '#presence'
import {
  CanvasSurface,
  DocumentStatusReporter,
  NO_HISTORY,
  type SessionStatus,
} from '#surfaces'
import { type BridgeTransport, webkitTransport } from '#transport'

import { type NativeRouteParams, readRouteParams } from './route-params.js'
import { useSessionStatus } from './session-status.js'

export type NativeBridgeProps = Omit<BackendProvidersProps, 'children'> &
  Omit<WorkspaceProvidersProps, 'children' | 'fallback'> & {
    /** Replaces the web view channel to the app, read on mount; e.g. a memory transport in tests. */
    transport?: BridgeTransport
  }

function OpenedDocument({ session }: { session: SessionStatus }) {
  const { doc, externalDataStore, ready } = useOpenDocument()
  const { componentRegistry } = useWorkspaceConfig()
  if (!doc || !ready) {
    return <DocumentStatusReporter session={session} history={NO_HISTORY} />
  }
  return (
    <CanvasSurface
      key={doc.ydoc.guid}
      doc={doc}
      registry={componentRegistry}
      externalDataStore={externalDataStore}
      session={session}
    />
  )
}

function NativeDocument({ params }: { params: NativeRouteParams }) {
  const state = useDocumentTarget(params)
  const session = useSessionStatus(state)
  return (
    <OpenDocument target={state.target}>
      <RemotePresence>
        <OpenedDocument session={session} />
      </RemotePresence>
    </OpenDocument>
  )
}

function NativeBridgePage({
  transport,
  componentRegistry,
  documentTypeRegistry,
  collections,
  resolve,
  lookupUrl,
  assetMetadataSchema,
  customControls,
  resolveDocumentHref,
  previewUrl,
  loadMessages,
  ...backend
}: NativeBridgeProps) {
  use(browser())
  const [channel] = useState(() => transport ?? webkitTransport())
  const [params] = useState(() => readRouteParams(window.location.search))
  if (!channel) return null
  return (
    <BridgeSession transport={channel} surface="canvas">
      <BackendProviders {...backend}>
        <ThemeProvider>
          <WorkspaceProviders
            componentRegistry={componentRegistry}
            documentTypeRegistry={documentTypeRegistry}
            collections={collections}
            resolve={resolve}
            lookupUrl={lookupUrl}
            assetMetadataSchema={assetMetadataSchema}
            customControls={customControls}
            resolveDocumentHref={resolveDocumentHref}
            previewUrl={previewUrl}
            loadMessages={loadMessages}
          >
            <Hocuspocus>
              <NativeDocument params={params} />
            </Hocuspocus>
          </WorkspaceProviders>
        </ThemeProvider>
      </BackendProviders>
    </BridgeSession>
  )
}

/**
 * The page the native rblocks app shows in its web view: signs in with the
 * session the app handed off, opens the document its URL names and talks to
 * the app over the native bridge. Renders nothing outside the app.
 */
export function NativeBridge(props: NativeBridgeProps) {
  return (
    <Suspense fallback={null}>
      <NativeBridgePage {...props} />
    </Suspense>
  )
}
