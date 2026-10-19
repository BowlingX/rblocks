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

import { bearerAuth } from './auth/bearer-auth.js'
import { grantableScopesLoader } from './auth/grantable-scopes.js'
import { stepUpGate, type StepUpEnv } from './auth/step-up.js'
import { createJwksVerifier } from './auth/verifier.js'
import { type McpAssetMetadataSchema } from './registry/asset-metadata.js'
import { projectCollectionRegistry } from './registry/collections.js'
import { projectDocumentTypeRegistry } from './registry/document-types.js'
import { projectSchemaRegistry } from './registry/project-schema.js'
import { initialScopes } from './scopes.js'
import { buildMcpServerFactory } from './server.js'
import {
  type McpAppOptions,
  validateAppOptions,
} from './tools/render/app-options.js'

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
}

export interface McpRouteHandlerOptions<
  TRegistry extends SchemaRegistry = SchemaRegistry,
  TDocumentTypes extends DocumentTypeRegistry = DocumentTypeRegistry,
> extends McpServerOptions<TRegistry, TDocumentTypes> {
  issuer: string
  jwksUrl: string
  /** Enforced on every request and asked for up front; includes `MCP_REQUIRED_SCOPES`. */
  requiredScopes: readonly string[]
  verifier?: OAuthTokenVerifier
  /** Overrides global `fetch` for the GraphQL-backed tools. Tests only. */
  fetchFn?: typeof fetch
}

function serverFactoryOptions(options: McpRouteHandlerOptions) {
  return {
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

// Wildcard and non-credentialed: auth is bearer-only, so the Origin carries
// no authority and restricting it would only lock out browser-based clients.
const corsPolicy = cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowHeaders: [
    'authorization',
    'content-type',
    'mcp-protocol-version',
    'mcp-session-id',
    'last-event-id',
    'traceparent',
    'tracestate',
  ],
  exposeHeaders: ['mcp-session-id', ...TRACE_RESPONSE_HEADERS],
})

export function createMcpRouteHandler<
  TRegistry extends SchemaRegistry,
  TDocumentTypes extends DocumentTypeRegistry,
>(
  options: McpRouteHandlerOptions<TRegistry, TDocumentTypes>,
): (request: Request) => Promise<Response> {
  const resourceUrl = new URL(options.resource)
  const verifier =
    options.verifier ??
    createJwksVerifier({
      jwksUrl: options.jwksUrl,
      issuer: options.issuer,
      audience: options.resource,
    })
  const resourceMetadataUrl = getOAuthProtectedResourceMetadataUrl(resourceUrl)
  const gate = bearerAuth(
    { verifier, requiredScopes: [...options.requiredScopes] },
    {
      requiredScopes: initialScopes(options.requiredScopes),
      resourceMetadataUrl,
    },
  )
  const stepUp = stepUpGate({
    resourceMetadataUrl,
    loadGrantableScopes: grantableScopesLoader(options),
  })
  const mcp = createMcpHandler(
    buildMcpServerFactory(serverFactoryOptions(options)),
  )

  const app = new Hono<StepUpEnv>()
  app.use('*', corsPolicy)
  app.use(
    '*',
    hostHeaderValidation(options.allowedHosts ?? [resourceUrl.hostname]),
  )
  app.use('*', gate)
  app.use('*', stepUp)
  app.all('*', (c) =>
    mcp.fetch(c.req.raw, {
      authInfo: c.get('authInfo'),
      parsedBody: c.get('parsedBody'),
    }),
  )

  return (request) => Promise.resolve(app.fetch(request))
}
