import { describe, expect, test } from 'vitest'

import { resolveAllowedOrigin } from '#lib/allowed-host.js'

function headers(init: Record<string, string> = {}): Headers {
  return new Headers(init)
}

// Host parsing, proxy-header gating and pattern matching are better-auth's;
// what is ours is the allowlist gate, the loopback scheme and the flag wiring.
describe('resolveAllowedOrigin', () => {
  const allowedHosts = ['localhost', 'localhost:9005', '*.example.com']

  test('returns the origin for an allowlisted host', () => {
    expect(
      resolveAllowedOrigin(headers(), 'http://localhost:9005/api/graphql', {
        allowedHosts,
      }),
    ).toBe('http://localhost:9005')
  })

  test('returns null for a host outside the allowlist', () => {
    expect(
      resolveAllowedOrigin(headers(), 'https://evil.example/api/graphql', {
        allowedHosts,
      }),
    ).toBeNull()
  })

  test('only reads forwarded headers when the deployment opts in', () => {
    const forwarded = headers({ 'x-forwarded-host': 'cms.example.com' })
    const requestUrl = 'http://localhost:9005/api/graphql'

    expect(resolveAllowedOrigin(forwarded, requestUrl, { allowedHosts })).toBe(
      'http://localhost:9005',
    )
    expect(
      resolveAllowedOrigin(forwarded, requestUrl, {
        allowedHosts,
        trustedProxyHeaders: true,
      }),
    ).toBe('http://cms.example.com')
  })

  test('falls back to http for a loopback host when nothing names a scheme', () => {
    expect(
      resolveAllowedOrigin(headers({ host: 'localhost:9005' }), undefined, {
        allowedHosts,
      }),
    ).toBe('http://localhost:9005')
  })

  test('returns null when no host can be determined', () => {
    expect(
      resolveAllowedOrigin(headers(), undefined, { allowedHosts }),
    ).toBeNull()
  })
})
