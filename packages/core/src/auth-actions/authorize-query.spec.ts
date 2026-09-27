import { describe, expect, it } from 'vitest'

import { widenedAuthorizeQuery } from './authorize-query.js'

describe('widenedAuthorizeQuery', () => {
  const REQUEST =
    'client_id=abc&scope=content%3Aread&resource=https%3A%2F%2Fa&resource=https%3A%2F%2Fb&state=s&sig=deadbeef'

  it('is null when the request already asks for every scope', () => {
    expect(widenedAuthorizeQuery(REQUEST, ['content:read'])).toBeNull()
  })

  it('re-issues the request for more scopes and asks for consent', () => {
    const params = new URLSearchParams(
      widenedAuthorizeQuery(REQUEST, ['content:read', 'content:write'])!,
    )

    expect(params.get('scope')).toBe('content:read content:write')
    expect(params.get('prompt')).toBe('consent')
    expect(params.getAll('resource')).toEqual(['https://a', 'https://b'])
    expect(params.get('state')).toBe('s')
  })
})
