'use client'

import { type ReactNode, Suspense, lazy, useEffect } from 'react'

import type { LoadMessages } from '#app/intl'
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
import { LanguageProvider } from '#app/intl/session-language-provider.jsx'
import { preloadWorkspace } from '#app/routes/editor/lazy.js'
import { SessionExpired } from '#app/session-expired'
import { SessionThemeProvider } from '#app/theme/session-theme-provider.jsx'
import { AppLoader } from '#app/ui/app-loader'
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
  Omit<WorkspaceProvidersProps, 'children'> & {
    /** Loads consumer message catalogs for a locale, merged into the app messages. */
    loadMessages?: LoadMessages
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
        <AppLoader>
          <PreloadWorkspace />
          <LanguageProvider
            loadMessages={loadMessages}
            fallback={<AppSkeleton />}
          >
            <EditorExtensionsProvider extensions={children}>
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
              >
                <Provider />
              </WorkspaceProviders>
            </EditorExtensionsProvider>
            <Toaster />
            {serviceWorker ? (
              <Suspense fallback={null}>
                <ServiceWorkerManager {...serviceWorker} />
              </Suspense>
            ) : null}
            <ReauthDialog />
            <SessionExpired />
          </LanguageProvider>
        </AppLoader>
      </SessionThemeProvider>
    </Toast.Provider>
  </BackendProviders>
)
