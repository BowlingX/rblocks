import type { SchemaRegistry } from '@rblocks/core/cms'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import type { McpServerOptions } from './handler.js'

import { createMcpAppVerifyHandler } from './app-verify.js'
import { createMcpRouteHandler } from './handler.js'
import { createProtectedResourceMetadataHandler } from './protected-resource.js'
import { MCP_REQUIRED_SCOPES, MCP_SUPPORTED_SCOPES } from './scopes.js'

export interface McpEndpointsOptions<
  TRegistry extends SchemaRegistry = SchemaRegistry,
  TDocumentTypes extends DocumentTypeRegistry = DocumentTypeRegistry,
> extends McpServerOptions<TRegistry, TDocumentTypes> {
  /** Base URL of the Blocks auth server, e.g. `https://api.example.com/api/auth`. */
  authUrl: string
  /** Expected `iss` claim. Defaults to `authUrl`. */
  issuer?: string
  resourceName?: string
}

export interface McpEndpoints {
  /** Mount at the `resource` path. */
  mcp: (request: Request) => Promise<Response>
  /** Mount at `/.well-known/oauth-protected-resource/**`. */
  protectedResource: (request: Request) => Response
  /** Mount at `app.verifyPath` (default `MCP_APP_VERIFY_PATH`) on the app origin; answers 404 until `app` is configured. */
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
    appVerify: options.app ? createMcpAppVerifyHandler(options.app) : notFound,
  }
}
