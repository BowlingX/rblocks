'use client'

import { type ReactNode, Suspense, lazy, useEffect } from 'react'

import type { ServiceWorkerOptions } from '#app/pwa/service-worker-manager.jsx'

import '#style.css'
import { BackendProviders, WorkspaceProviders } from '#app/app-providers.jsx'
import { useSession } from '#app/auth/client.jsx'
import { ReauthDialog } from '#app/auth/reauth'
import { EditorExtensionsProvider } from '#app/editor-extensions.jsx'
import { type ProviderProps, splitProviderProps } from '#app/provider-props.js'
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

type Props = ProviderProps & {
  /**
   * Registers a service worker for the editor (installable PWA). Provide the
   * worker script URL and optionally scope; omit to disable registration.
   */
  serviceWorker?: ServiceWorkerOptions
  /** Non-visual extensions mounted inside the editor workspace, e.g. in-browser agent tools. */
  children?: ReactNode
}

export const Main = ({ serviceWorker, children, ...providers }: Props) => {
  const { backend, workspace } = splitProviderProps(providers)
  return (
    <BackendProviders {...backend}>
      <Toast.Provider>
        <SessionThemeProvider>
          <PreloadWorkspace />
          <WorkspaceProviders {...workspace} fallback={<AppSkeleton />}>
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
}
