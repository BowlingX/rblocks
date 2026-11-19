import type {
  AuthInfo,
  Implementation,
  McpServerFactory,
} from '@modelcontextprotocol/server'
import type { SchemaRegistry } from '@rblocks/core/cms'
import type { LookupTransport } from '@rblocks/core/cms/lookups'
import type {
  CollectionRegistry,
  DocumentTypeRegistry,
} from '@rblocks/core/schema'

import { McpServer } from '@modelcontextprotocol/server'

import type {
  BackendCredential,
  BackendCredentials,
} from './auth/backend-token.js'
import type { GraphQLClient } from './graphql/client.js'
import type { CollectionDescriptor } from './registry/collections.js'
import type { DocumentTypeDescriptor } from './registry/document-types.js'
import type { ComponentDescriptor } from './registry/project-schema.js'
import type { CaptureStore } from './stores/capture-store.js'
import type { McpAppOptions } from './tools/render/app-options.js'

import packageJson from '../package.json' with { type: 'json' }
import { listedScopes } from './auth/grantable-scopes.js'
import { BLOCKS_MCP_ICONS } from './brand.js'
import { agentIdentity } from './collab/identity.js'
import { createGraphQLClient } from './graphql/client.js'
import { SERVER_INSTRUCTIONS } from './instructions.js'
import {
  projectAssetMetadataSchema,
  type McpAssetMetadataSchema,
} from './registry/asset-metadata.js'
import { CLIENT_CREDENTIALS_EXTENSION } from './scopes.js'
import { registerAssetMetadataTool } from './tools/assets/describe-metadata.js'
import { registerAssetTools } from './tools/assets/find-assets.js'
import { registerFinishUploadTool } from './tools/assets/finish-upload.js'
import { registerUpdateAssetTool } from './tools/assets/update-asset.js'
import { registerUploadAssetTool } from './tools/assets/upload-asset.js'
import { registerAuditTools } from './tools/audit/register.js'
import { registerCollectionTools } from './tools/collections/register.js'
import { registerComponentTools } from './tools/components.js'
import { registerContentReadTools } from './tools/content-read.js'
import {
  type CreateDocumentInputSchema,
  createDocumentInputSchema,
  registerCreateDocumentTool,
} from './tools/create-document.js'
import { registerDocumentTypesTool } from './tools/document-types.js'
import { registerEditDocumentTool } from './tools/edit-document.js'
import { ToolServer } from './tools/guard.js'
import { registerLookupTool, searchLookupInput } from './tools/lookups.js'
import { readLiveDocument } from './tools/read-live.js'
import { registerFindUsagesTool } from './tools/references/find-usages.js'
import { captureOwnerOf } from './tools/render/capture-store.js'
import {
  type PreviewApp,
  preparePreviewApp,
  registerRenderTools,
} from './tools/render/register.js'
import { snapshotScopeOf } from './tools/render/snapshot-memo.js'
import { isWithoutUi } from './tools/render/ui-meta.js'
import { registerManageTreeTool } from './tools/trees/manage-tree.js'
import { registerUserTools } from './tools/users/register.js'
import { registerCreateVariantTool } from './tools/variants/create-variant.js'
import { registerUpdateVariantTool } from './tools/variants/update-variant.js'

export const DEFAULT_SERVER_INFO: Implementation = {
  name: packageJson.name,
  version: packageJson.version,
  icons: [...BLOCKS_MCP_ICONS],
}

export interface McpServerFactoryOptions {
  components: ComponentDescriptor[]
  documentTypes: DocumentTypeDescriptor[]
  /** GraphQL endpoint the content tools query as the requesting user. */
  graphqlEndpoint: string
  /** Websocket URL of the collaboration endpoint, for the editing tools. */
  collabUrl: string
  /** What every token holds; the base of each tool's `securitySchemes`. */
  requiredScopes: readonly string[]
  /** The live schemas, needed to materialise and validate node props. */
  schemaRegistry: SchemaRegistry
  /** The live document-type schemas, needed to validate document metadata. */
  documentTypeRegistry: DocumentTypeRegistry
  collections: CollectionDescriptor[]
  /** The live collection schemas, needed to parse and validate items. */
  collectionRegistry: CollectionRegistry
  /** The workspace's custom asset-metadata schema; absent when the app defines none. */
  assetMetadataSchema?: McpAssetMetadataSchema
  /** Hostnames `upload_asset` may fetch a `sourceUrl` from. Empty means any public host. */
  uploadAllowedHosts?: readonly string[]
  /** Runs the app's lookups in process; absent when the app defines none. */
  lookup?: LookupTransport
  /** Mount of `@rblocks/mcp/app`; enables the MCP Apps preview tools. */
  app?: McpAppOptions
  serverInfo?: Implementation
  /** Exchanges the caller's token for the backend credential the content tools act with. */
  backendCredentials: BackendCredentials
  /** Hands screenshots from the app view to the model. */
  captures: CaptureStore
  fetchFn?: typeof fetch
}

/** Who the content tools act for, and how they reach the backend as them. */
interface Caller {
  auth: AuthInfo
  gql: GraphQLClient
  credential: () => Promise<BackendCredential>
}

/** What the factory derives from its options once, for every server it builds. */
interface PreparedTools {
  preview: PreviewApp | null
  assetMetadata: Record<string, unknown> | null
  createDocumentInput: CreateDocumentInputSchema
  lookupInput: ReturnType<typeof searchLookupInput>
}

function editContextOf(options: McpServerFactoryOptions, gql: GraphQLClient) {
  return {
    gql,
    components: options.components,
    schemaRegistry: options.schemaRegistry,
    documentTypes: options.documentTypes,
    documentTypeRegistry: options.documentTypeRegistry,
    lookup: options.lookup,
  }
}

function registerReadTools(
  tools: ToolServer,
  options: McpServerFactoryOptions,
  { auth, gql, credential }: Caller,
  { preview, assetMetadata }: PreparedTools,
) {
  registerContentReadTools(tools, {
    gql,
    readLive: async (target, read) =>
      await readLiveDocument(
        {
          collabUrl: options.collabUrl,
          credential: await credential(),
          variantId: target.variantId,
          documentId: target.documentId,
          user: () => agentIdentity(gql),
          registry: options.schemaRegistry,
        },
        read,
      ),
  })
  registerAssetTools(tools, gql)
  registerFindUsagesTool(tools, gql)
  if (assetMetadata) {
    registerAssetMetadataTool(tools, assetMetadata)
  }
  if (preview) {
    registerRenderTools(tools, {
      ...editContextOf(options, gql),
      collectionRegistry: options.collectionRegistry,
      preview,
      snapshotScope: snapshotScopeOf(auth.token),
      captures: options.captures,
      captureOwner: captureOwnerOf(auth),
      withoutUi: isWithoutUi(auth),
    })
  }
}

function registerWriteTools(
  tools: ToolServer,
  options: McpServerFactoryOptions,
  { gql, credential }: Caller,
  { createDocumentInput }: PreparedTools,
) {
  registerManageTreeTool(tools, gql)
  registerUpdateAssetTool(tools, gql, options.assetMetadataSchema)
  registerUploadAssetTool(tools, {
    gql,
    ...(options.uploadAllowedHosts
      ? { allowedHosts: options.uploadAllowedHosts }
      : {}),
  })
  registerFinishUploadTool(tools, gql)
  registerUserTools(tools, gql)
  registerAuditTools(tools, gql)
  registerCreateDocumentTool(tools, gql, createDocumentInput)
  registerCreateVariantTool(tools, gql)
  registerUpdateVariantTool(tools, gql)
  registerEditDocumentTool(tools, {
    ...editContextOf(options, gql),
    collabUrl: options.collabUrl,
    credential,
  })
}

function registerCallerTools(
  tools: ToolServer,
  options: McpServerFactoryOptions,
  auth: AuthInfo,
  prepared: PreparedTools,
) {
  const gql = createGraphQLClient({
    endpoint: options.graphqlEndpoint,
    authInfo: auth,
    backendCredentials: options.backendCredentials,
    fetchFn: options.fetchFn,
  })
  const credential = () => options.backendCredentials(auth)
  const caller = { auth, gql, credential }
  registerReadTools(tools, options, caller, prepared)
  registerWriteTools(tools, options, caller, prepared)
  registerCollectionTools(tools, {
    gql,
    lookup: options.lookup,
    collections: options.collections,
    registry: options.collectionRegistry,
  })
  if (options.lookup && prepared.lookupInput) {
    registerLookupTool(tools, options.lookup, prepared.lookupInput)
  }
}

/** The server factory, and the `fingerprint` of the tools it lists to a caller holding every scope: equal for equal tools. */
export function buildMcpServerFactory(options: McpServerFactoryOptions): {
  factory: McpServerFactory
  fingerprint: string
} {
  const serverInfo = options.serverInfo ?? DEFAULT_SERVER_INFO
  const prepared: PreparedTools = {
    preview: options.app ? preparePreviewApp(options.app) : null,
    assetMetadata: options.assetMetadataSchema
      ? projectAssetMetadataSchema(options.assetMetadataSchema)
      : null,
    createDocumentInput: createDocumentInputSchema(options.documentTypes),
    lookupInput: searchLookupInput([
      ...options.components,
      ...options.documentTypes,
      ...options.collections,
    ]),
  }
  const fingerprint = JSON.stringify([
    options.components,
    options.documentTypes,
    options.collections,
    prepared.assetMetadata,
    prepared.preview !== null,
    options.lookup !== undefined,
  ])
  const factory: McpServerFactory = (ctx) => {
    const server = new McpServer(serverInfo, {
      instructions: SERVER_INSTRUCTIONS,
      capabilities: { extensions: { [CLIENT_CREDENTIALS_EXTENSION]: {} } },
    })
    const auth = ctx.authInfo
    const tools = new ToolServer(server, {
      required: options.requiredScopes,
      offered: auth && listedScopes(auth),
    })
    registerComponentTools(tools, options.components)
    registerDocumentTypesTool(tools, options.documentTypes)

    // Content tools act as the caller, so they exist only where a token does; the
    // endpoint gate already rejects unauthenticated requests, this guards other paths.
    if (auth?.token) registerCallerTools(tools, options, auth, prepared)
    return server
  }
  return { factory, fingerprint }
}
