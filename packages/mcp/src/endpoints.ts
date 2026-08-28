import type { Implementation } from '@modelcontextprotocol/server'
import type { SchemaRegistry } from '@rblocks/core/cms'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import type { McpAssetMetadataSchema } from './registry/asset-metadata.js'
import type { McpAppOptions } from './tools/render/app-options.js'

import { createMcpAppVerifyHandler } from './app-verify.js'
import { createMcpRouteHandler } from './handler.js'
import { createProtectedResourceMetadataHandler } from './protected-resource.js'
import { MCP_REQUIRED_SCOPES, MCP_SUPPORTED_SCOPES } from './scopes.js'

export interface McpEndpointsOptions<
  TRegistry extends SchemaRegistry = SchemaRegistry,
  TDocumentTypes extends DocumentTypeRegistry = DocumentTypeRegistry,
> {
  schemaRegistry: TRegistry
  /** Document types a page or template may be created as. */
  documentTypeRegistry?: TDocumentTypes
  /** The workspace's `assetMetadataSchema`, describing an asset's custom fields. */
  assetMetadataSchema?: McpAssetMetadataSchema
  /** Hostnames `upload_asset` may fetch a `sourceUrl` from. Empty means any public host. */
  uploadAllowedHosts?: readonly string[]
  /** Mount of `@rblocks/mcp/app`; enables the MCP Apps preview tools. */
  app?: McpAppOptions
  /** GraphQL endpoint the content tools query as the requesting user. */
  graphqlEndpoint: string
  /** Websocket URL of the collaboration endpoint. */
  collabUrl: string
  /** Canonical public URL of the MCP endpoint, e.g. `https://app.example.com/api/mcp`. */
  resource: string
  /** Base URL of the Blocks auth server, e.g. `https://api.example.com/api/auth`. */
  authUrl: string
  /** Expected `iss` claim. Defaults to `authUrl`. */
  issuer?: string
  resourceName?: string
  /** Replaces `DEFAULT_SERVER_INFO` whole; spread `BLOCKS_MCP_ICONS` to keep the branding. */
  serverInfo?: Implementation
  /** Hostnames without ports. Defaults to the hostname of `resource`. */
  allowedHosts?: string[]
}

export interface McpEndpoints {
  /** Mount at the `resource` path. */
  mcp: (request: Request) => Promise<Response>
  /** Mount at `/.well-known/oauth-protected-resource/**`. */
  protectedResource: (request: Request) => Response
  /** Mount at `MCP_APP_VERIFY_PATH` on the app origin; answers 404 until `app` is configured. */
  appVerify: (request: Request) => Response
}

const notFound = () => new Response(null, { status: 404 })

/** Builds both surfaces from one config so their advertised scopes cannot drift. */
export function createMcpEndpoints<
  TRegistry extends SchemaRegistry,
  TDocumentTypes extends DocumentTypeRegistry,
>(options: McpEndpointsOptions<TRegistry, TDocumentTypes>): McpEndpoints {
  return {
    mcp: createMcpRouteHandler({
      schemaRegistry: options.schemaRegistry,
      ...(options.documentTypeRegistry
        ? { documentTypeRegistry: options.documentTypeRegistry }
        : {}),
      ...(options.assetMetadataSchema
        ? { assetMetadataSchema: options.assetMetadataSchema }
        : {}),
      ...(options.uploadAllowedHosts
        ? { uploadAllowedHosts: options.uploadAllowedHosts }
        : {}),
      ...(options.app ? { app: options.app } : {}),
      graphqlEndpoint: options.graphqlEndpoint,
      collabUrl: options.collabUrl,
      resource: options.resource,
      issuer: options.issuer ?? options.authUrl,
      jwksUrl: `${options.authUrl}/jwks`,
      requiredScopes: [...MCP_REQUIRED_SCOPES],
      ...(options.serverInfo ? { serverInfo: options.serverInfo } : {}),
      ...(options.allowedHosts ? { allowedHosts: options.allowedHosts } : {}),
    }),
    protectedResource: createProtectedResourceMetadataHandler({
      resource: options.resource,
      authorizationServers: [options.authUrl],
      scopesSupported: [...MCP_SUPPORTED_SCOPES],
      ...(options.resourceName ? { resourceName: options.resourceName } : {}),
    }),
    appVerify: options.app
      ? createMcpAppVerifyHandler(
          options.app.secret,
          new URL(options.app.url).origin,
        )
      : notFound,
  }
}
