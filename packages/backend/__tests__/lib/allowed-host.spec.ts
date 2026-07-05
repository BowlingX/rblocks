import { describe, expect, test } from 'vitest'

import { matchesHostPattern, resolveAllowedOrigin } from '#lib/allowed-host.js'

describe('matchesHostPattern', () => {
  test('exact match is case-insensitive and scheme/path-stripped', () => {
    expect(matchesHostPattern('localhost:9005', 'localhost:9005')).toBe(true)
    expect(matchesHostPattern('CMS.Example.com', 'cms.example.com')).toBe(true)
    expect(
      matchesHostPattern('cms.example.com', 'https://cms.example.com/x'),
    ).toBe(true)
    expect(matchesHostPattern('cms.example.com', 'other.example.com')).toBe(
      false,
    )
  })

  test('wildcard matches subdomains but not the bare domain or others', () => {
    expect(matchesHostPattern('api.example.com', '*.example.com')).toBe(true)
    expect(matchesHostPattern('a.b.example.com', '*.example.com')).toBe(true)
    expect(matchesHostPattern('example.com', '*.example.com')).toBe(false)
    expect(matchesHostPattern('evil.com', '*.example.com')).toBe(false)
  })
})

function headers(init: Record<string, string> = {}): Headers {
  return new Headers(init)
}

describe('resolveAllowedOrigin', () => {
  const allowed = ['localhost', 'localhost:9005', '*.example.com']

  test('returns the origin for an allowlisted forwarded host', () => {
    expect(
      resolveAllowedOrigin(
        headers({ 'x-forwarded-host': 'cms.example.com' }),
        undefined,
        allowed,
      ),
    ).toBe('https://cms.example.com')
  })

  test('honours x-forwarded-proto', () => {
    expect(
      resolveAllowedOrigin(
        headers({
          'x-forwarded-host': 'cms.example.com',
          'x-forwarded-proto': 'http',
        }),
        undefined,
        allowed,
      ),
    ).toBe('http://cms.example.com')
  })

  test('rejects an unlisted (spoofed) host', () => {
    expect(
      resolveAllowedOrigin(
        headers({ 'x-forwarded-host': 'evil.example' }),
        'http://localhost:9005/api/graphql',
        allowed,
      ),
    ).toBeNull()
  })

  test('ignores a malformed forwarded host and falls back to the request url', () => {
    expect(
      resolveAllowedOrigin(
        headers({ 'x-forwarded-host': 'ev il..host' }),
        'http://localhost:9005/api/graphql',
        allowed,
      ),
    ).toBe('http://localhost:9005')
  })

  test('derives host + http scheme from the request url for loopback', () => {
    expect(
      resolveAllowedOrigin(headers(), 'http://localhost/api/graphql', allowed),
    ).toBe('http://localhost')
  })

  test('returns null when no host can be determined', () => {
    expect(resolveAllowedOrigin(headers(), undefined, allowed)).toBeNull()
  })
})
