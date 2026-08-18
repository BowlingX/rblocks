import type { SchemaRegistry } from '@rblocks/core/cms'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import { hostHeaderValidation } from '@modelcontextprotocol/hono'
import {
  bearerAuthChallengeResponse,
  createMcpHandler,
  getOAuthProtectedResourceMetadataUrl,
  verifyBearerToken,
  type AuthInfo,
  type Implementation,
  type OAuthTokenVerifier,
} from '@modelcontextprotocol/server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'

import { createJwksVerifier } from './auth/verifier.js'
import {
  type McpAssetMetadataSchema,
  projectAssetMetadataSchema,
} from './registry/asset-metadata.js'
import { projectDocumentTypeRegistry } from './registry/document-types.js'
import { projectSchemaRegistry } from './registry/project-schema.js'
import { MCP_SUPPORTED_SCOPES } from './scopes.js'
import { buildMcpServerFactory } from './server.js'

export interface McpRouteHandlerOptions<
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
  /** GraphQL endpoint the content tools query as the requesting user. */
  graphqlEndpoint: string
  /** Websocket URL of the collaboration endpoint, e.g. `ws://localhost:9005/api/collaboration`. */
  collabUrl: string
  /** Must be an exact member of the authorization server's `validAudiences`. */
  resource: string
  issuer: string
  jwksUrl: string
  /** Enforced on every request. Keep to the minimum a read-only client needs. */
  requiredScopes: string[]
  serverInfo?: Implementation
  /** Hostnames without ports. Defaults to the hostname of `resource`. */
  allowedHosts?: string[]
  verifier?: OAuthTokenVerifier
  /** Overrides global `fetch` for the GraphQL-backed tools. Tests only. */
  fetchFn?: typeof fetch
}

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

  const verifyOptions = { verifier, requiredScopes: options.requiredScopes }
  // The challenge names every requestable scope, not just the enforced ones: clients
  // request its `scope` verbatim, so anything missing here is never asked for or granted.
  const challenge = {
    requiredScopes: [...MCP_SUPPORTED_SCOPES],
    resourceMetadataUrl: getOAuthProtectedResourceMetadataUrl(resourceUrl),
  }

  const mcp = createMcpHandler(
    buildMcpServerFactory({
      components: projectSchemaRegistry(options.schemaRegistry),
      documentTypes: projectDocumentTypeRegistry(
        options.documentTypeRegistry ?? {},
      ),
      graphqlEndpoint: options.graphqlEndpoint,
      collabUrl: options.collabUrl,
      schemaRegistry: options.schemaRegistry as never,
      documentTypeRegistry: options.documentTypeRegistry ?? {},
      ...(options.assetMetadataSchema
        ? {
            assetMetadataSchema: projectAssetMetadataSchema(
              options.assetMetadataSchema,
            ),
          }
        : {}),
      ...(options.uploadAllowedHosts
        ? { uploadAllowedHosts: options.uploadAllowedHosts }
        : {}),
      ...(options.serverInfo ? { serverInfo: options.serverInfo } : {}),
      ...(options.fetchFn ? { fetchFn: options.fetchFn } : {}),
    }),
  )

  const app = new Hono()

  // Wildcard and non-credentialed: auth is bearer-only, so the Origin carries
  // no authority and restricting it would only lock out browser-based clients.
  app.use(
    '*',
    cors({
      origin: '*',
      allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowHeaders: [
        'authorization',
        'content-type',
        'mcp-protocol-version',
        'mcp-session-id',
        'last-event-id',
      ],
      exposeHeaders: ['mcp-session-id'],
    }),
  )

  app.use(
    '*',
    hostHeaderValidation(options.allowedHosts ?? [resourceUrl.hostname]),
  )

  app.all('*', async (c) => {
    let auth: AuthInfo
    try {
      auth = await verifyBearerToken(
        c.req.header('authorization'),
        verifyOptions,
      )
    } catch (error) {
      return bearerAuthChallengeResponse(error, challenge)
    }
    return mcp.fetch(c.req.raw, { authInfo: auth })
  })

  return (request) => Promise.resolve(app.fetch(request))
}
