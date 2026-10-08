import { describe, expect, test } from 'vitest'

import { resolveBackendUrls } from './backend-urls.js'

describe('resolveBackendUrls', () => {
  test('derives all urls from an https baseURL origin', () => {
    expect(resolveBackendUrls({ baseURL: 'https://api.example.com' })).toEqual({
      assetProxyBase: 'https://api.example.com/api/assets',
      avatarBase: 'https://api.example.com/api/avatars/',
      graphqlUrl: 'https://api.example.com/api/graphql',
      collaborationUrl: 'wss://api.example.com/api/collaboration',
    })
  })

  test('derives ws collaboration url from an http baseURL', () => {
    expect(
      resolveBackendUrls({ baseURL: 'http://localhost:9005' }).collaborationUrl,
    ).toBe('ws://localhost:9005/api/collaboration')
  })

  test('strips path segments from the baseURL', () => {
    expect(
      resolveBackendUrls({ baseURL: 'https://api.example.com/api/auth' })
        .graphqlUrl,
    ).toBe('https://api.example.com/api/graphql')
  })

  test('explicit overrides win over derivation', () => {
    const urls = resolveBackendUrls({
      baseURL: 'https://api.example.com',
      assetProxyBasePath: '/custom/assets',
      graphqlUrl: 'https://other.example.com/graphql',
    })
    expect(urls.assetProxyBase).toBe('/custom/assets')
    expect(urls.graphqlUrl).toBe('https://other.example.com/graphql')
  })

  test('falls back to same-origin urls without a baseURL', () => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    expect(resolveBackendUrls({})).toEqual({
      assetProxyBase: '/api/assets',
      avatarBase: '/api/avatars/',
      graphqlUrl: undefined,
      collaborationUrl: `${proto}//${window.location.host}/api/collaboration`,
    })
  })

  test('treats an unparseable baseURL like an absent one', () => {
    expect(resolveBackendUrls({ baseURL: 'not a url' }).graphqlUrl).toBe(
      undefined,
    )
  })
})
