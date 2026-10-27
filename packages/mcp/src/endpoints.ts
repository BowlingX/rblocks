import type { SchemaRegistry } from '@rblocks/core/cms'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import type { McpServerOptions } from './handler.js'

import { createMcpAppVerifyHandler } from './app-verify.js'
import { createMcpRouteHandler } from './handler.js'
import { createProtectedResourceMetadataHandler } from './protected-resource.js'
import { endpointScopes, initialScopes, type McpScope } from './scopes.js'
import { createMemoryStores } from './stores/index.js'

export interface McpEndpointsOptions<
  TRegistry extends SchemaRegistry = SchemaRegistry,
  TDocumentTypes extends DocumentTypeRegistry = DocumentTypeRegistry,
> extends McpServerOptions<TRegistry, TDocumentTypes> {
  /** Base URL of the Blocks auth server, e.g. `https://api.example.com/api/auth`. */
  authUrl: string
  /** Expected `iss` claim. Defaults to `authUrl`. */
  issuer?: string
  resourceName?: string
  /** Scopes every request needs on top of `MCP_REQUIRED_SCOPES`; `user:manage` or `audit:read` limit the endpoint to admins. */
  requiredScopes?: readonly McpScope[]
}

export interface McpEndpoints {
  /** Mount at the `resource` path. */
  mcp: (request: Request) => Promise<Response>
  /** Mount at `/.well-known/oauth-protected-resource/**`. */
  protectedResource: (request: Request) => Response
  /** Mount at `app.verifyPath` (default `MCP_APP_VERIFY_PATH`) on the app origin; answers 404 until `app` is configured. */
  appVerify: (request: Request) => Promise<Response>
}

const notFound = () => Promise.resolve(new Response(null, { status: 404 }))

/** Builds both surfaces from one config so their advertised scopes cannot drift. */
export function createMcpEndpoints<
  TRegistry extends SchemaRegistry,
  TDocumentTypes extends DocumentTypeRegistry,
>(options: McpEndpointsOptions<TRegistry, TDocumentTypes>): McpEndpoints {
  const required = endpointScopes(options.requiredScopes)
  const stores = options.stores ?? createMemoryStores()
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
      lookups: options.lookups,
      collections: options.collections,
      indexSpec: options.indexSpec,
      ...(options.app ? { app: options.app } : {}),
      graphqlEndpoint: options.graphqlEndpoint,
      collabUrl: options.collabUrl,
      resource: options.resource,
      issuer: options.issuer ?? options.authUrl,
      jwksUrl: `${options.authUrl}/jwks`,
      authUrl: options.authUrl,
      exchangeClient: options.exchangeClient,
      backendUrl: options.backendUrl,
      dpopReplayStore: options.dpopReplayStore,
      stores,
      exchangeState: options.exchangeState,
      requiredScopes: required,
      ...(options.serverInfo ? { serverInfo: options.serverInfo } : {}),
      ...(options.allowedHosts ? { allowedHosts: options.allowedHosts } : {}),
    }),
    protectedResource: createProtectedResourceMetadataHandler({
      resource: options.resource,
      authorizationServers: [options.issuer ?? options.authUrl],
      scopesSupported: initialScopes(required),
      ...(options.resourceName ? { resourceName: options.resourceName } : {}),
    }),
    appVerify: options.app
      ? createMcpAppVerifyHandler(options.app, { once: stores.once })
      : notFound,
  }
}
