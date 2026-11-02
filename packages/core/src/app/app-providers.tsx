'use client'

import { type ComponentProps, type ReactNode, use, useMemo } from 'react'

import { useApolloClient } from '@apollo/client/react'

import type { RegistryInput } from '#app/registry'
import type { ComponentRegistry, ResolveAction } from '#cms'
import type { CollectionRegistry, DocumentTypeRegistry } from '#schema'
import type { CustomControls } from '#ui/form/json-form'

import { ApolloClientProvider } from '#app/apollo'
import { AuthClientProvider } from '#app/auth/client.jsx'
import { resolveBackendUrls } from '#app/backend-urls.js'
import { useEditorResolve } from '#app/editor-resolve.js'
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
import { PresenceAvatarBase } from '#editor/presence/presence-avatar-base.js'
import { ASSET_RESOLVER_NAME, createEditorAssetPreview } from '#fields'
import { CollaborationUrlProvider } from '#sync/collaboration-url.jsx'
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
  children: ReactNode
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

type WorkspaceOptions = Omit<WorkspaceProvidersProps, 'children'>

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
  return { config, assetRecords, lookup }
}

/**
 * Registries, resolvers, lookups and asset records of the workspace, resolved
 * against the locale. Renders inside `BackendProviders` and the language provider.
 */
export function WorkspaceProviders({
  children,
  ...options
}: WorkspaceProvidersProps) {
  const { config, assetRecords, lookup } = useWorkspaceConfigValue(options)
  return (
    <WorkspaceConfigProvider value={config}>
      <AssetRecordsContext value={assetRecords}>
        <LookupProvider transport={lookup}>{children}</LookupProvider>
      </AssetRecordsContext>
    </WorkspaceConfigProvider>
  )
}
