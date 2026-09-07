import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client'

import type { McpRouteHandlerOptions } from '#handler.js'

import { MCP_REQUIRED_SCOPES } from '#scopes.js'

export const RESOURCE = 'https://app.example.com/api/mcp'
export const HOST = 'app.example.com'
export const GRAPHQL_ENDPOINT = 'https://api.example.com/api/graphql'

/** The route options every spec shares; add the registries, verifier and fetch on top. */
export const ROUTE_OPTIONS = {
  resource: RESOURCE,
  issuer: 'https://auth.example.com/api/auth',
  jwksUrl: 'https://auth.example.com/api/auth/jwks',
  requiredScopes: [...MCP_REQUIRED_SCOPES],
  graphqlEndpoint: GRAPHQL_ENDPOINT,
  collabUrl: 'ws://collab.test/api/collaboration',
} satisfies Partial<McpRouteHandlerOptions>

/** Connects a client to `handler` in process, sending the Host header the route allowlists. */
export async function connectClient(
  handler: (request: Request) => Promise<Response>,
  token: string,
) {
  const client = new Client({ name: 'spec', version: '0.0.0' })
  await client.connect(
    new StreamableHTTPClientTransport(new URL(RESOURCE), {
      authProvider: { token: () => Promise.resolve(token) },
      fetch: (url, init) =>
        handler(
          new Request(url, {
            ...init,
            headers: {
              ...Object.fromEntries(new Headers(init?.headers)),
              host: HOST,
            },
          }),
        ),
    }),
  )
  return client
}
