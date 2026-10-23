import type { OAuthProtectedResourceMetadata } from '@modelcontextprotocol/server'

import { DPOP_SIGNING_ALGORITHMS } from '@better-auth/core/oauth2'

export interface ProtectedResourceMetadataOptions {
  /** Canonical public URL of the MCP endpoint this document describes. */
  resource: string
  /** Issuer URLs of the authorization servers that mint tokens for it. */
  authorizationServers: string[]
  scopesSupported?: string[]
  resourceName?: string
  resourceDocumentation?: string
}

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers':
    'authorization, content-type, mcp-protocol-version',
} as const

export function buildProtectedResourceMetadata(
  options: ProtectedResourceMetadataOptions,
): OAuthProtectedResourceMetadata {
  return {
    resource: options.resource,
    authorization_servers: options.authorizationServers,
    bearer_methods_supported: ['header'],
    dpop_signing_alg_values_supported: [...DPOP_SIGNING_ALGORITHMS],
    dpop_bound_access_tokens_required: false,
    ...(options.scopesSupported
      ? { scopes_supported: options.scopesSupported }
      : {}),
    ...(options.resourceName ? { resource_name: options.resourceName } : {}),
    ...(options.resourceDocumentation
      ? { resource_documentation: options.resourceDocumentation }
      : {}),
  }
}

export function createProtectedResourceMetadataHandler(
  options: ProtectedResourceMetadataOptions,
): (request: Request) => Response {
  const body = JSON.stringify(buildProtectedResourceMetadata(options))

  return (request) => {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS })
    }
    if (request.method !== 'GET') {
      return new Response(null, {
        status: 405,
        headers: { ...CORS_HEADERS, allow: 'GET, OPTIONS' },
      })
    }
    return new Response(body, {
      status: 200,
      headers: { ...CORS_HEADERS, 'content-type': 'application/json' },
    })
  }
}
