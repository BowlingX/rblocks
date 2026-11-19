import type { DpopReplayStore } from '@better-auth/core/oauth2'
import type { SchemaRegistry } from '@rblocks/core/cms'
import type { ContentIndexSpec } from '@rblocks/core/cms/index-spec'
import type { LookupRegistry } from '@rblocks/core/cms/lookups'
import type {
  CollectionRegistry,
  DocumentTypeRegistry,
} from '@rblocks/core/schema'

import { hostHeaderValidation } from '@modelcontextprotocol/hono'
import {
  createMcpHandler,
  getOAuthProtectedResourceMetadataUrl,
  type Implementation,
  type OAuthTokenVerifier,
} from '@modelcontextprotocol/server'
import { createLocalLookupTransport } from '@rblocks/core/cms/lookups'
import { TRACE_RESPONSE_HEADERS } from '@rblocks/core/observability'
import { Hono } from 'hono'
import { cors } from 'hono/cors'

import { accessTokenAuth } from './auth/access-token-auth.js'
import {
  type BackendCredentials,
  createBackendCredentials,
  type ExchangeClient,
  type ExchangeState,
} from './auth/backend-token.js'
import { grantableScopesLoader } from './auth/grantable-scopes.js'
import { messagesOf, stepUpGate, type StepUpEnv } from './auth/step-up.js'
import { createJwksVerifier } from './auth/verifier.js'
import { type McpAssetMetadataSchema } from './registry/asset-metadata.js'
import { projectCollectionRegistry } from './registry/collections.js'
import { projectDocumentTypeRegistry } from './registry/document-types.js'
import { projectSchemaRegistry } from './registry/project-schema.js'
import { initialScopes } from './scopes.js'
import { buildMcpServerFactory } from './server.js'
import {
  createMemoryStores,
  dpopReplayStoreOf,
  type McpStores,
} from './stores/index.js'
import { announceTools, toolSurfaceOf } from './tool-surface.js'
import {
  type McpAppOptions,
  validateAppOptions,
} from './tools/render/app-options.js'
import { withUiDeclaration } from './tools/render/ui-meta.js'

/** What the MCP server exposes and where it is reachable, shared by both mounts. */
export interface McpServerOptions<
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
  /** The app's lookup resolvers; enables `search_lookup` and checks written lookup values. */
  lookups?: LookupRegistry
  /** The app's collections; enables the collection tools. */
  collections?: CollectionRegistry
  /** The app's content index spec, as the backend syncs it; derived from `collections` when left out. */
  indexSpec?: ContentIndexSpec
  /** Mount of `@rblocks/mcp/app`; enables the MCP Apps preview tools. */
  app?: McpAppOptions
  /** GraphQL endpoint the content tools query as the requesting user. */
  graphqlEndpoint: string
  /** Websocket URL of the collaboration endpoint, e.g. `ws://localhost:9005/api/collaboration`. */
  collabUrl: string
  /** Canonical public URL of the MCP endpoint; must be an exact member of the authorization server's `resources`. */
  resource: string
  /** Replaces `DEFAULT_SERVER_INFO` whole; spread `BLOCKS_MCP_ICONS` to keep the branding. */
  serverInfo?: Implementation
  /** Hostnames without ports. Defaults to the hostname of `resource`. */
  allowedHosts?: string[]
  /** The provisioned resource-server client (`oauth-client create --kind resource-server`) that exchanges callers' tokens for backend tokens. */
  exchangeClient: ExchangeClient
  /** Public URL of the Blocks backend, such as `https://cms.example.com`. Proofs for backend requests name this origin, so `graphqlEndpoint`, `collabUrl` and `authUrl` may use internal hostnames; defaults to each endpoint's own origin. */
  backendUrl?: string
  /** Remembers used DPoP proofs. Defaults to the `once` store of `stores`. */
  dpopReplayStore?: DpopReplayStore
  /** What the endpoint keeps between requests: used DPoP proofs and MCP App nonces, and screenshots on their way from the app view to the model. Defaults to memory, which covers a single instance; pass `createRedisStores` when several serve the endpoint. */
  stores?: McpStores
  /** The proof key and exchanged tokens; pass one from `createExchangeState` that outlives the handler to keep exchanged tokens when the handler is rebuilt. */
  exchangeState?: ExchangeState
}

export interface McpRouteHandlerOptions<
  TRegistry extends SchemaRegistry = SchemaRegistry,
  TDocumentTypes extends DocumentTypeRegistry = DocumentTypeRegistry,
> extends McpServerOptions<TRegistry, TDocumentTypes> {
  issuer: string
  jwksUrl: string
  /** The authorization server's base URL, such as `https://cms.example.com/api/auth`. */
  authUrl: string
  /** Enforced on every request and asked for up front; includes `MCP_REQUIRED_SCOPES`. */
  requiredScopes: readonly string[]
  /** Must surface a DPoP-bound token's `cnf` claim as `extra.cnf`, or that token is accepted as a bearer token. */
  verifier?: OAuthTokenVerifier
  /** Overrides global `fetch` for the token exchange and the GraphQL-backed tools. Tests only. */
  fetchFn?: typeof fetch
}

type WithStores = McpRouteHandlerOptions & { stores: McpStores }

function serverFactoryOptions(
  options: WithStores,
  backendCredentials: BackendCredentials,
) {
  return {
    backendCredentials,
    captures: options.stores.captures,
    components: projectSchemaRegistry(options.schemaRegistry),
    documentTypes: projectDocumentTypeRegistry(
      options.documentTypeRegistry ?? {},
    ),
    graphqlEndpoint: options.graphqlEndpoint,
    collabUrl: options.collabUrl,
    requiredScopes: options.requiredScopes,
    schemaRegistry: options.schemaRegistry,
    documentTypeRegistry: options.documentTypeRegistry ?? {},
    collections: projectCollectionRegistry(
      options.collections ?? {},
      options.indexSpec,
    ),
    collectionRegistry: options.collections ?? {},
    assetMetadataSchema: options.assetMetadataSchema,
    uploadAllowedHosts: options.uploadAllowedHosts,
    serverInfo: options.serverInfo,
    fetchFn: options.fetchFn,
    lookup: options.lookups?.size
      ? createLocalLookupTransport(options.lookups)
      : undefined,
    ...(options.app ? { app: validateAppOptions(options.app) } : {}),
  }
}

// Wildcard and non-credentialed: auth rides the authorization header, so the Origin
// carries no authority and restricting it would only lock out browser-based clients.
const corsPolicy = cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowHeaders: [
    'authorization',
    'dpop',
    'content-type',
    'mcp-protocol-version',
    'mcp-session-id',
    'last-event-id',
    'traceparent',
    'tracestate',
  ],
  exposeHeaders: [
    'mcp-session-id',
    'www-authenticate',
    ...TRACE_RESPONSE_HEADERS,
  ],
})

function accessGate(options: WithStores, resourceMetadataUrl: string) {
  const verifier =
    options.verifier ??
    createJwksVerifier({
      jwksUrl: options.jwksUrl,
      issuer: options.issuer,
      audience: options.resource,
    })
  return accessTokenAuth(
    {
      verifier,
      requiredScopes: options.requiredScopes,
      resource: options.resource,
      replayStore:
        options.dpopReplayStore ?? dpopReplayStoreOf(options.stores.once),
    },
    {
      requiredScopes: initialScopes(options.requiredScopes),
      resourceMetadataUrl,
    },
  )
}

function mcpHandlerOf(
  options: WithStores,
  backendCredentials: BackendCredentials,
) {
  const { factory, fingerprint } = buildMcpServerFactory(
    serverFactoryOptions(options, backendCredentials),
  )
  const surface = toolSurfaceOf(options.resource)
  const mcp = createMcpHandler(factory, { bus: surface.bus })
  announceTools(surface, mcp.notify, fingerprint)
  return mcp
}

export function createMcpRouteHandler<
  TRegistry extends SchemaRegistry,
  TDocumentTypes extends DocumentTypeRegistry,
>(
  options: McpRouteHandlerOptions<TRegistry, TDocumentTypes>,
): (request: Request) => Promise<Response> {
  const resourceUrl = new URL(options.resource)
  const resourceMetadataUrl = getOAuthProtectedResourceMetadataUrl(resourceUrl)
  const backendCredentials = createBackendCredentials({
    authUrl: options.authUrl,
    backendUrl: options.backendUrl,
    client: options.exchangeClient,
    fetchFn: options.fetchFn,
    state: options.exchangeState,
  })
  const resolved = {
    ...options,
    stores: options.stores ?? createMemoryStores(),
  }
  const gate = accessGate(resolved, resourceMetadataUrl)
  const stepUp = stepUpGate({
    resourceMetadataUrl,
    loadGrantableScopes: grantableScopesLoader({
      graphqlEndpoint: options.graphqlEndpoint,
      backendCredentials,
      fetchFn: options.fetchFn,
    }),
  })
  const mcp = mcpHandlerOf(resolved, backendCredentials)

  const app = new Hono<StepUpEnv>()
  app.use('*', corsPolicy)
  app.use(
    '*',
    hostHeaderValidation(options.allowedHosts ?? [resourceUrl.hostname]),
  )
  app.use('*', gate)
  app.use('*', stepUp)
  app.all('*', (c) => {
    const parsedBody = c.get('parsedBody')
    return mcp.fetch(c.req.raw, {
      authInfo: withUiDeclaration(c.get('authInfo'), messagesOf(parsedBody)),
      parsedBody,
    })
  })

  return (request) => Promise.resolve(app.fetch(request))
}
