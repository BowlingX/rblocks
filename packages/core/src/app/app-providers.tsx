'use client'

import { type ComponentProps, type ReactNode, use, useMemo } from 'react'

import { useApolloClient } from '@apollo/client/react'

import type { LoadMessages } from '#app/intl'
import type { RegistryInput } from '#app/registry'
import type { ComponentRegistry, ResolveAction } from '#cms'
import type { CollectionRegistry, DocumentTypeRegistry } from '#schema'
import type { CustomControls } from '#ui/form/json-form'

import { ApolloClientProvider } from '#app/apollo'
import { AuthClientProvider } from '#app/auth/client.jsx'
import { SessionGate } from '#app/auth/session-gate.jsx'
import { resolveBackendUrls } from '#app/backend-urls.js'
import { useEditorResolve } from '#app/editor-resolve.js'
import { LanguageProvider } from '#app/intl/session-language-provider.jsx'
import { useRegistryInput } from '#app/intl/use-registry-input.js'
import { useLookupTransport } from '#app/lookup-transport.js'
import {
  WorkspaceConfigProvider,
  type WorkspaceConfigValue,
} from '#app/workspace-config.jsx'
import { SocketReconnectedContext } from '#cms/apollo/socket-reconnected.js'
import { AssetRecordsContext } from '#cms/assets/asset-records-context.js'
import { createAssetRecords } from '#cms/assets/asset-records.js'
import {
  AssetProxyBaseProvider,
  useAssetProxyBase,
} from '#cms/assets/proxy-context.jsx'
import { deriveSchemaRegistry } from '#cms/renderer/derive-schema-registry.js'
import { ASSET_RESOLVER_NAME, createEditorAssetPreview } from '#fields'
import { CollaborationUrlProvider } from '#sync/collaboration-url.jsx'
import { PresenceAvatarBase } from '#sync/presence-avatar-base.js'
import { LookupProvider } from '#ui/form/json-form/theme/lookup-context.jsx'

export type BackendProvidersProps = ComponentProps<
  typeof AuthClientProvider
> & {
  /** GraphQL endpoint override. Defaults to `<baseURL origin>/api/graphql`, else `/api/graphql`. */
  graphqlUrl?: string
  /**
   * Base URL of the backend asset routes (proxy/download) used by asset fields
   * in the editor. Defaults to `<baseURL origin>/api/assets`, else `/api/assets`.
   */
  assetProxyBasePath?: string
}

/** Session, GraphQL client, collaboration socket, avatar and asset routes of one rblocks backend. */
export function BackendProviders({
  graphqlUrl,
  assetProxyBasePath,
  children,
  ...authProps
}: BackendProvidersProps) {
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
            <AssetProxyBaseProvider base={backendUrls.assetProxyBase}>
              {children}
            </AssetProxyBaseProvider>
          </PresenceAvatarBase>
        </CollaborationUrlProvider>
      </ApolloClientProvider>
    </AuthClientProvider>
  )
}

export interface WorkspaceProvidersProps {
  /** Registry object, or a factory receiving `intl` for localized schema metadata. */
  componentRegistry: RegistryInput<ComponentRegistry>
  documentTypeRegistry?: RegistryInput<DocumentTypeRegistry>
  /** Collections managed in the CMS view, keyed by their `name`, or a factory receiving `intl`. */
  collections?: RegistryInput<CollectionRegistry>
  resolve?: ResolveAction
  /** URL of the app route that runs the requests of lookup fields */
  lookupUrl?: string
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
  /** Shown until the session and the messages of its locale have loaded. */
  fallback?: ReactNode
  children: ReactNode
}

type WorkspaceProps = Omit<WorkspaceProvidersProps, 'children' | 'fallback'>

/** The props of a page that renders inside `BackendProviders` and `WorkspaceProviders`. */
export type ProviderProps = Omit<BackendProvidersProps, 'children'> &
  WorkspaceProps

/** Splits a page's props into those of `BackendProviders` and of `WorkspaceProviders`. */
export function splitProviderProps<P extends ProviderProps>({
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
}: P) {
  const workspace: WorkspaceProps = {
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
  }
  return { backend, workspace }
}

function useAssetRecords() {
  const client = useApolloClient()
  const onReconnect = use(SocketReconnectedContext)
  return useMemo(
    () => createAssetRecords(client, onReconnect),
    [client, onReconnect],
  )
}

function useAssetPreviews(
  proxyBase: string,
  records: ReturnType<typeof useAssetRecords>,
) {
  return useMemo(
    () => ({
      [ASSET_RESOLVER_NAME]: createEditorAssetPreview({ proxyBase, records }),
    }),
    [proxyBase, records],
  )
}

type WorkspaceOptions = Omit<
  WorkspaceProvidersProps,
  'children' | 'loadMessages' | 'fallback'
>

function useResolvedRegistries(options: WorkspaceOptions) {
  return {
    componentRegistry: useRegistryInput(options.componentRegistry),
    documentTypeRegistry: useRegistryInput(options.documentTypeRegistry),
    collections: useRegistryInput(options.collections),
    assetMetadataSchema: useRegistryInput(options.assetMetadataSchema),
  }
}

function useWorkspaceConfigValue(options: WorkspaceOptions) {
  const { resolve, customControls, resolveDocumentHref, previewUrl } = options
  const proxyBase = useAssetProxyBase()
  const lookup = useLookupTransport(options.lookupUrl)
  const {
    componentRegistry,
    documentTypeRegistry,
    collections,
    assetMetadataSchema,
  } = useResolvedRegistries(options)
  const assetRecords = useAssetRecords()
  const editorResolve = useEditorResolve({
    resolve,
    proxyBase,
    records: assetRecords,
    collections,
    documentTypes: documentTypeRegistry,
    resolveDocumentHref,
  })
  const previews = useAssetPreviews(proxyBase, assetRecords)
  const config = useMemo<WorkspaceConfigValue>(
    () => ({
      schemaRegistry: deriveSchemaRegistry(componentRegistry),
      componentRegistry,
      documentTypeRegistry,
      collections,
      resolve: editorResolve.resolve,
      resolveWith: editorResolve.resolveWith,
      lookup,
      previews,
      assetMetadataSchema,
      customControls,
      resolveDocumentHref,
      previewUrl,
    }),
    [
      componentRegistry,
      documentTypeRegistry,
      collections,
      editorResolve,
      lookup,
      previews,
      assetMetadataSchema,
      customControls,
      resolveDocumentHref,
      previewUrl,
    ],
  )
  return { config, assetRecords }
}

function WorkspaceConfigProviders({
  options,
  children,
}: {
  options: WorkspaceOptions
  children: ReactNode
}) {
  const { config, assetRecords } = useWorkspaceConfigValue(options)
  return (
    <WorkspaceConfigProvider value={config}>
      <AssetRecordsContext value={assetRecords}>
        <LookupProvider transport={config.lookup}>{children}</LookupProvider>
      </AssetRecordsContext>
    </WorkspaceConfigProvider>
  )
}

/**
 * The signed-in workspace: waits for the session, loads the messages of its
 * locale, then resolves registries, resolvers, lookups and asset records
 * against that locale. Renders inside `BackendProviders`.
 */
export function WorkspaceProviders({
  loadMessages,
  fallback = null,
  children,
  ...options
}: WorkspaceProvidersProps) {
  return (
    <SessionGate fallback={fallback}>
      <LanguageProvider loadMessages={loadMessages} fallback={fallback}>
        <WorkspaceConfigProviders options={options}>
          {children}
        </WorkspaceConfigProviders>
      </LanguageProvider>
    </SessionGate>
  )
}
