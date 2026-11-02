'use client'

import { type ReactNode, Suspense, lazy, useEffect } from 'react'

import type { ServiceWorkerOptions } from '#app/pwa/service-worker-manager.jsx'

import '#style.css'
import {
  BackendProviders,
  type BackendProvidersProps,
  WorkspaceProviders,
  type WorkspaceProvidersProps,
} from '#app/app-providers.jsx'
import { useSession } from '#app/auth/client.jsx'
import { ReauthDialog } from '#app/auth/reauth'
import { EditorExtensionsProvider } from '#app/editor-extensions.jsx'
import { preloadWorkspace } from '#app/routes/editor/lazy.js'
import { SessionExpired } from '#app/session-expired'
import { SessionThemeProvider } from '#app/theme/session-theme-provider.jsx'
import { AppSkeleton } from '#app/ui/app-skeleton'
import { Toast, Toaster } from '#ui/toast'

const ServiceWorkerManager = lazy(() =>
  import('#app/pwa/service-worker-manager.jsx').then((m) => ({
    default: m.ServiceWorkerManager,
  })),
)

const Provider = lazy(() =>
  import('#app/routes.jsx').then((m) => ({ default: m.Provider })),
)

function PreloadWorkspace() {
  const signedIn = Boolean(useSession().data?.session)
  useEffect(() => {
    if (signedIn) preloadWorkspace()
  }, [signedIn])
  return null
}

type Props = BackendProvidersProps &
  Omit<WorkspaceProvidersProps, 'children' | 'fallback'> & {
    /**
     * Registers a service worker for the editor (installable PWA). Provide the
     * worker script URL and optionally scope; omit to disable registration.
     */
    serviceWorker?: ServiceWorkerOptions
    /** Non-visual extensions mounted inside the editor workspace, e.g. in-browser agent tools. */
    children?: ReactNode
  }

export const Main = ({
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
  serviceWorker,
  children,
  ...backendProps
}: Props) => (
  <BackendProviders {...backendProps}>
    <Toast.Provider>
      <SessionThemeProvider>
        <PreloadWorkspace />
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
          fallback={<AppSkeleton />}
        >
          <EditorExtensionsProvider extensions={children}>
            <Provider />
          </EditorExtensionsProvider>
          <Toaster />
          {serviceWorker ? (
            <Suspense fallback={null}>
              <ServiceWorkerManager {...serviceWorker} />
            </Suspense>
          ) : null}
          <ReauthDialog />
          <SessionExpired />
        </WorkspaceProviders>
      </SessionThemeProvider>
    </Toast.Provider>
  </BackendProviders>
)
