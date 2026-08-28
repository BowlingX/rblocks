import { MCP_APP_VERIFY_PATH } from '@rblocks/mcp'
import { describe, expect, it } from 'vitest'

import { serverConfig } from '@/config'
import {
  appVerifyHandler,
  mcpAppOptions,
  mcpHandler,
  protectedResourceHandler,
} from '@/lib/mcp'

const resource = serverConfig.BLOCKS_MCP_RESOURCE
const resourceUrl = new URL(resource)

function challengeScopes(header: string | null) {
  const match = /scope="([^"]*)"/u.exec(header ?? '')
  return (match?.[1] ?? '').split(' ').filter(Boolean)
}

function unauthorizedRequest() {
  return mcpHandler(
    new Request(resource, {
      method: 'POST',
      headers: { host: resourceUrl.host, 'content-type': 'application/json' },
      body: '{}',
    }),
  )
}

function metadataRequest() {
  return protectedResourceHandler(
    new Request(
      `${resourceUrl.origin}/.well-known/oauth-protected-resource${resourceUrl.pathname}`,
    ),
  )
}

describe('MCP resource advertisement', () => {
  it('challenges unauthenticated requests', async () => {
    const response = await unauthorizedRequest()
    expect(response.status).toBe(401)
    expect(response.headers.get('www-authenticate')).toContain(
      'resource_metadata=',
    )
  })

  it('advertises exactly the scopes the metadata document supports', async () => {
    const challenge = (await unauthorizedRequest()).headers.get(
      'www-authenticate',
    )
    const metadata = (await metadataRequest().json()) as {
      scopes_supported?: string[]
    }
    // Clients request the challenge's `scope` verbatim, falling back to
    // `scopes_supported` only when it is absent; the two must agree or agents
    // connect with fewer scopes than the tools need.
    expect(challengeScopes(challenge)).toEqual(metadata.scopes_supported)
  })

  it('advertises offline_access', async () => {
    const challenge = (await unauthorizedRequest()).headers.get(
      'www-authenticate',
    )
    // Refresh tokens are advertisement-driven: a client that is never told
    // about offline_access never requests it, and five-minute access tokens
    // make a connection without a refresh token unusable.
    expect(challengeScopes(challenge)).toContain('offline_access')
  })

  it('answers browser preflight on the MCP endpoint', async () => {
    const response = await mcpHandler(
      new Request(resource, {
        method: 'OPTIONS',
        headers: { host: resourceUrl.host },
      }),
    )
    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe('*')
  })

  it('describes the configured resource', async () => {
    const metadata = (await metadataRequest().json()) as { resource: string }
    expect(metadata.resource).toBe(resource)
  })
})

describe('mcpAppOptions', () => {
  it('derives the preview and editor URLs from the self URL', () => {
    expect(
      mcpAppOptions({
        BLOCKS_SELF_URL: 'https://app.example.com',
        BLOCKS_MCP_APP_SECRET: 'spec-secret-long-enough',
      }),
    ).toEqual({
      url: 'https://app.example.com/mcp-app',
      editorUrl: 'https://app.example.com/editor',
      secret: 'spec-secret-long-enough',
    })
  })

  it('refuses forged preview nonces on the verify route', () => {
    const response = appVerifyHandler(
      new Request(`${resourceUrl.origin}${MCP_APP_VERIFY_PATH}?n=forged`),
    )
    expect(response.status).toBe(403)
  })

  it('lets a public preview URL override the derived one', () => {
    expect(
      mcpAppOptions({
        BLOCKS_SELF_URL: 'http://localhost:3000',
        BLOCKS_MCP_APP_URL: 'https://preview.example.com/mcp-app',
        BLOCKS_MCP_APP_SECRET: 'spec-secret-long-enough',
      }).url,
    ).toBe('https://preview.example.com/mcp-app')
  })
})
