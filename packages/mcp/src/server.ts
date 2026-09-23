import type {
  Implementation,
  McpServerFactory,
} from '@modelcontextprotocol/server'
import type { SchemaRegistry } from '@rblocks/core/cms'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import { McpServer } from '@modelcontextprotocol/server'

import type { GraphQLClient } from './graphql/client.js'
import type { DocumentTypeDescriptor } from './registry/document-types.js'
import type { ComponentDescriptor } from './registry/project-schema.js'
import type { McpAppOptions } from './tools/render/app-options.js'

import packageJson from '../package.json' with { type: 'json' }
import { BLOCKS_MCP_ICONS } from './brand.js'
import { agentIdentity } from './collab/identity.js'
import { createGraphQLClient } from './graphql/client.js'
import { SERVER_INSTRUCTIONS } from './instructions.js'
import {
  projectAssetMetadataSchema,
  type McpAssetMetadataSchema,
} from './registry/asset-metadata.js'
import {
  ASSET_WRITE_SCOPE,
  CONTENT_WRITE_SCOPE,
  USER_MANAGE_SCOPE,
  AUDIT_READ_SCOPE,
} from './scopes.js'
import { registerAssetMetadataTool } from './tools/assets/describe-metadata.js'
import { registerAssetTools } from './tools/assets/find-assets.js'
import { registerFinishUploadTool } from './tools/assets/finish-upload.js'
import { registerUpdateAssetTool } from './tools/assets/update-asset.js'
import { registerUploadAssetTool } from './tools/assets/upload-asset.js'
import { registerAuditTools } from './tools/audit/register.js'
import { registerComponentTools } from './tools/components.js'
import { registerContentReadTools } from './tools/content-read.js'
import { registerCreateDocumentTool } from './tools/create-document.js'
import { registerDocumentTypesTool } from './tools/document-types.js'
import { registerEditDocumentTool } from './tools/edit-document.js'
import { ToolServer } from './tools/guard.js'
import { readLiveDocument } from './tools/read-live.js'
import { registerFindUsagesTool } from './tools/references/find-usages.js'
import {
  type PreviewApp,
  preparePreviewApp,
  registerRenderTools,
} from './tools/render/register.js'
import { snapshotScopeOf } from './tools/render/snapshot-memo.js'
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
  /** The live schemas, needed to materialise and validate node props. */
  schemaRegistry: SchemaRegistry
  /** The live document-type schemas, needed to validate document metadata. */
  documentTypeRegistry: DocumentTypeRegistry
  /** The workspace's custom asset-metadata schema; absent when the app defines none. */
  assetMetadataSchema?: McpAssetMetadataSchema
  /** Hostnames `upload_asset` may fetch a `sourceUrl` from. Empty means any public host. */
  uploadAllowedHosts?: readonly string[]
  /** Mount of `@rblocks/mcp/app`; enables the MCP Apps preview tools. */
  app?: McpAppOptions
  serverInfo?: Implementation
  fetchFn?: typeof fetch
}

function editContextOf(options: McpServerFactoryOptions, gql: GraphQLClient) {
  return {
    gql,
    components: options.components,
    schemaRegistry: options.schemaRegistry,
    documentTypes: options.documentTypes,
    documentTypeRegistry: options.documentTypeRegistry,
  }
}

function registerReadTools(
  tools: ToolServer,
  options: McpServerFactoryOptions,
  gql: GraphQLClient,
  token: string,
  preview: PreviewApp | null,
  assetMetadata: Record<string, unknown> | null,
) {
  registerContentReadTools(tools, {
    gql,
    readLive: async (target) =>
      await readLiveDocument({
        collabUrl: options.collabUrl,
        token,
        variantId: target.variantId,
        documentId: target.documentId,
        user: () => agentIdentity(gql),
        registry: options.schemaRegistry,
      }),
  })
  registerAssetTools(tools, gql)
  registerFindUsagesTool(tools, gql)
  if (assetMetadata) {
    registerAssetMetadataTool(tools, assetMetadata)
  }
  if (preview) {
    registerRenderTools(tools, {
      ...editContextOf(options, gql),
      preview,
      snapshotScope: snapshotScopeOf(token),
    })
  }
}

/**
 * The gate requires only the read pair, so write scopes are checked here; the
 * backend re-derives the user's live permissions on every request anyway.
 */
function registerWriteTools(
  tools: ToolServer,
  options: McpServerFactoryOptions,
  gql: GraphQLClient,
  token: string,
  scopes: readonly string[],
) {
  if (scopes.includes(ASSET_WRITE_SCOPE)) {
    registerUpdateAssetTool(tools, gql, options.assetMetadataSchema)
    registerUploadAssetTool(tools, {
      gql,
      ...(options.uploadAllowedHosts
        ? { allowedHosts: options.uploadAllowedHosts }
        : {}),
    })
    registerFinishUploadTool(tools, gql)
  }
  // One tool spans all four trees, and the asset tree answers to another scope.
  if (
    scopes.includes(CONTENT_WRITE_SCOPE) ||
    scopes.includes(ASSET_WRITE_SCOPE)
  ) {
    registerManageTreeTool(tools, { gql, scopes })
  }
  if (scopes.includes(USER_MANAGE_SCOPE)) registerUserTools(tools, gql)
  if (scopes.includes(AUDIT_READ_SCOPE)) registerAuditTools(tools, gql)
  if (!scopes.includes(CONTENT_WRITE_SCOPE)) return

  registerCreateDocumentTool(tools, gql, options.documentTypes)
  registerCreateVariantTool(tools, gql)
  registerUpdateVariantTool(tools, gql)
  registerEditDocumentTool(tools, {
    ...editContextOf(options, gql),
    collabUrl: options.collabUrl,
    token,
  })
}

export function buildMcpServerFactory(
  options: McpServerFactoryOptions,
): McpServerFactory {
  const serverInfo = options.serverInfo ?? DEFAULT_SERVER_INFO
  const preview = options.app ? preparePreviewApp(options.app) : null
  const assetMetadata = options.assetMetadataSchema
    ? projectAssetMetadataSchema(options.assetMetadataSchema)
    : null
  return (ctx) => {
    const server = new McpServer(serverInfo, {
      instructions: SERVER_INSTRUCTIONS,
    })
    const tools = new ToolServer(server)
    registerComponentTools(tools, options.components)
    registerDocumentTypesTool(tools, options.documentTypes)

    // Content tools act as the caller, so they exist only where a token does; the
    // endpoint gate already rejects unauthenticated requests, this guards other paths.
    const token = ctx.authInfo?.token
    if (token) {
      const gql = createGraphQLClient({
        endpoint: options.graphqlEndpoint,
        token,
        ...(options.fetchFn ? { fetchFn: options.fetchFn } : {}),
      })
      registerReadTools(tools, options, gql, token, preview, assetMetadata)
      registerWriteTools(tools, options, gql, token, ctx.authInfo?.scopes ?? [])
    }
    return server
  }
}
