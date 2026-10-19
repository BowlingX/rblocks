'use client'

import {
  ComponentProps,
  type ReactNode,
  Suspense,
  lazy,
  use,
  useEffect,
  useMemo,
} from 'react'

import { useApolloClient } from '@apollo/client/react'

import type { LoadMessages } from '#app/intl'
import type { ServiceWorkerOptions } from '#app/pwa/service-worker-manager.jsx'
import type { RegistryInput } from '#app/registry'
import type { ComponentRegistry, ResolveAction } from '#cms'

import '#style.css'
import type { CollectionRegistry, DocumentTypeRegistry } from '#schema'
import type { CustomControls } from '#ui/form/json-form'

import { ApolloClientProvider } from '#app/apollo'
import { AuthClientProvider, useSession } from '#app/auth/client.jsx'
import { ReauthDialog } from '#app/auth/reauth'
import { resolveBackendUrls } from '#app/backend-urls.js'
import { EditorExtensionsProvider } from '#app/editor-extensions.jsx'
import { useEditorResolve } from '#app/editor-resolve.js'
import { LanguageProvider } from '#app/intl/session-language-provider.jsx'
import { useRegistryInput } from '#app/intl/use-registry-input.js'
import { useLookupTransport } from '#app/lookup-transport.js'
import { preloadWorkspace } from '#app/routes/editor/lazy.js'
import { SessionExpired } from '#app/session-expired'
import { SessionThemeProvider } from '#app/theme/session-theme-provider.jsx'
import { AppLoader } from '#app/ui/app-loader'
import { AppSkeleton } from '#app/ui/app-skeleton'
import {
  WorkspaceConfigProvider,
  type WorkspaceConfigValue,
} from '#app/workspace-config.jsx'
import { SocketReconnectedContext } from '#cms/apollo/socket-reconnected.js'
import { AssetRecordsContext } from '#cms/assets/asset-records-context.js'
import { createAssetRecords } from '#cms/assets/asset-records.js'
import { AssetProxyBaseProvider } from '#cms/assets/proxy-context.jsx'
import { deriveSchemaRegistry } from '#cms/renderer/derive-schema-registry.js'
import { PresenceAvatarBase } from '#editor/presence/presence-avatar-base.js'
import { ASSET_RESOLVER_NAME, createEditorAssetPreview } from '#fields'
import { CollaborationUrlProvider } from '#sync/collaboration-url.jsx'
import { LookupProvider } from '#ui/form/json-form/theme/lookup-context.jsx'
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

type Props = ComponentProps<typeof AuthClientProvider> & {
  /** GraphQL endpoint override. Defaults to `<baseURL origin>/api/graphql`, else `/api/graphql`. */
  graphqlUrl?: string
  /** Registry object, or a factory receiving `intl` for localized schema metadata. */
  componentRegistry: RegistryInput<ComponentRegistry>
  documentTypeRegistry?: RegistryInput<DocumentTypeRegistry>
  /** Collections managed in the CMS view, keyed by their `name`, or a factory receiving `intl`. */
  collections?: RegistryInput<CollectionRegistry>
  resolve?: ResolveAction
  /** URL of the app route that runs the requests of lookup fields */
  lookupUrl?: string
  /**
   * Base URL of the backend asset routes (proxy/download) used by asset fields
   * in the editor. Defaults to `<baseURL origin>/api/assets`, else `/api/assets`.
   */
  assetProxyBasePath?: string
  /** Additional metadata schema merged into the asset edit form, or a factory receiving `intl`. */
  assetMetadataSchema?: RegistryInput<
    NonNullable<WorkspaceConfigValue['assetMetadataSchema']>
  >
  /** Custom form controls referenced by component, document-meta, and asset-metadata schemas via `createCustomField`. */
  customControls?: CustomControls
  /** Turns a document link into a URL, so the editor renders and follows the same address the app does. Defaults to `/<slugPath>`. */
  resolveDocumentHref?: WorkspaceConfigValue['resolveDocumentHref']
  previewUrl?: WorkspaceConfigValue['previewUrl']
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

type ShellProps = Pick<
  Props,
  | 'componentRegistry'
  | 'documentTypeRegistry'
  | 'collections'
  | 'resolve'
  | 'lookupUrl'
  | 'assetMetadataSchema'
  | 'customControls'
  | 'resolveDocumentHref'
  | 'previewUrl'
> & { assetProxyBasePath: string }

function useAssetRecords() {
  const client = useApolloClient()
  const onReconnect = use(SocketReconnectedContext)
  return useMemo(
    () => createAssetRecords(client, onReconnect),
    [client, onReconnect],
  )
}

const Shell = ({
  componentRegistry,
  documentTypeRegistry,
  collections,
  resolve,
  lookupUrl,
  assetProxyBasePath,
  assetMetadataSchema,
  customControls,
  resolveDocumentHref,
  previewUrl,
}: ShellProps) => {
  const lookup = useLookupTransport(lookupUrl)
  const resolvedComponents = useRegistryInput(componentRegistry)
  const resolvedDocumentTypes = useRegistryInput(documentTypeRegistry)
  const resolvedCollections = useRegistryInput(collections)
  const resolvedAssetMetadata = useRegistryInput(assetMetadataSchema)
  const assetRecords = useAssetRecords()
  const editorResolve = useEditorResolve({
    resolve,
    proxyBase: assetProxyBasePath,
    records: assetRecords,
    collections: resolvedCollections,
    documentTypes: resolvedDocumentTypes,
    resolveDocumentHref,
  })
  const previews = useMemo(
    () => ({
      [ASSET_RESOLVER_NAME]: createEditorAssetPreview({
        proxyBase: assetProxyBasePath,
        records: assetRecords,
      }),
    }),
    [assetProxyBasePath, assetRecords],
  )
  const workspaceConfig = useMemo<WorkspaceConfigValue>(
    () => ({
      schemaRegistry: deriveSchemaRegistry(resolvedComponents),
      componentRegistry: resolvedComponents,
      documentTypeRegistry: resolvedDocumentTypes,
      collections: resolvedCollections,
      resolve: editorResolve.resolve,
      resolveWith: editorResolve.resolveWith,
      lookup,
      previews,
      assetMetadataSchema: resolvedAssetMetadata,
      customControls,
      resolveDocumentHref,
      previewUrl,
    }),
    [
      resolvedComponents,
      resolvedDocumentTypes,
      resolvedCollections,
      editorResolve,
      lookup,
      previews,
      resolvedAssetMetadata,
      customControls,
      resolveDocumentHref,
      previewUrl,
    ],
  )

  return (
    <WorkspaceConfigProvider value={workspaceConfig}>
      <AssetProxyBaseProvider base={assetProxyBasePath}>
        <AssetRecordsContext value={assetRecords}>
          <LookupProvider transport={lookup}>
            <Provider />
          </LookupProvider>
        </AssetRecordsContext>
      </AssetProxyBaseProvider>
    </WorkspaceConfigProvider>
  )
}

export const Main = ({
  graphqlUrl,
  componentRegistry,
  documentTypeRegistry,
  collections,
  resolve,
  lookupUrl,
  assetProxyBasePath,
  assetMetadataSchema,
  customControls,
  resolveDocumentHref,
  loadMessages,
  serviceWorker,
  previewUrl,
  children,
  ...authProps
}: Props) => {
  const backendUrls = resolveBackendUrls({
    baseURL: authProps.baseURL,
    assetProxyBasePath,
    graphqlUrl,
  })
  return (
    <AuthClientProvider {...authProps}>
      <ApolloClientProvider graphqlUrl={backendUrls.graphqlUrl}>
        <CollaborationUrlProvider url={backendUrls.collaborationUrl}>
          <PresenceAvatarBase value={backendUrls.avatarBase}>
            <Toast.Provider>
              <SessionThemeProvider>
                <AppLoader>
                  <PreloadWorkspace />
                  <LanguageProvider
                    loadMessages={loadMessages}
                    fallback={<AppSkeleton />}
                  >
                    <EditorExtensionsProvider extensions={children}>
                      <Shell
                        componentRegistry={componentRegistry}
                        documentTypeRegistry={documentTypeRegistry}
                        collections={collections}
                        resolve={resolve}
                        lookupUrl={lookupUrl}
                        assetProxyBasePath={backendUrls.assetProxyBase}
                        assetMetadataSchema={assetMetadataSchema}
                        customControls={customControls}
                        resolveDocumentHref={resolveDocumentHref}
                        previewUrl={previewUrl}
                      />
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
          </PresenceAvatarBase>
        </CollaborationUrlProvider>
      </ApolloClientProvider>
    </AuthClientProvider>
  )
}
