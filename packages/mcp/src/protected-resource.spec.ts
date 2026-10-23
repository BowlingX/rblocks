import { describe, expect, it } from 'vitest'

import { createProtectedResourceMetadataHandler } from './protected-resource.js'

const handler = createProtectedResourceMetadataHandler({
  resource: 'https://app.example.com/api/mcp',
  authorizationServers: ['https://auth.example.com/api/auth'],
  scopesSupported: ['content:read', 'content:write'],
  resourceName: 'Blocks CMS',
})

const url =
  'https://app.example.com/.well-known/oauth-protected-resource/api/mcp'

describe('createProtectedResourceMetadataHandler', () => {
  it('serves the RFC 9728 document', async () => {
    const response = handler(new Request(url))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      resource: 'https://app.example.com/api/mcp',
      authorization_servers: ['https://auth.example.com/api/auth'],
      bearer_methods_supported: ['header'],
      dpop_signing_alg_values_supported: [
        'EdDSA',
        'ES256',
        'ES512',
        'PS256',
        'RS256',
      ],
      dpop_bound_access_tokens_required: false,
      scopes_supported: ['content:read', 'content:write'],
      resource_name: 'Blocks CMS',
    })
  })

  it('is readable cross-origin', () => {
    const response = handler(new Request(url))
    expect(response.headers.get('access-control-allow-origin')).toBe('*')
    expect(response.headers.get('content-type')).toBe('application/json')
  })

  it('answers preflight', () => {
    const response = handler(new Request(url, { method: 'OPTIONS' }))
    expect(response.status).toBe(204)
  })

  it('rejects non-GET methods', () => {
    const response = handler(new Request(url, { method: 'POST' }))
    expect(response.status).toBe(405)
    expect(response.headers.get('allow')).toBe('GET, OPTIONS')
  })

  it('omits optional members that were not configured', async () => {
    const minimal = createProtectedResourceMetadataHandler({
      resource: 'https://app.example.com/api/mcp',
      authorizationServers: ['https://auth.example.com/api/auth'],
    })
    const body = (await minimal(new Request(url)).json()) as Record<
      string,
      unknown
    >
    expect(body).not.toHaveProperty('scopes_supported')
    expect(body).not.toHaveProperty('resource_name')
  })
})
