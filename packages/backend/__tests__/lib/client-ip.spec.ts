import { describe, expect, test } from 'vitest'

import { FORWARDED_FOR_HEADER, withClientIp } from '#lib/client-ip.js'

function request(headers: Record<string, string> = {}) {
  return new Request('http://localhost:9005/api/auth/sign-in/email', {
    method: 'POST',
    headers,
    body: '{"email":"a@example.com"}',
  })
}

describe('withClientIp', () => {
  test('appends the peer as the last hop when proxies are trusted', async () => {
    const wrapped = withClientIp(
      request({ [FORWARDED_FOR_HEADER]: '203.0.113.9' }),
      '::ffff:10.0.0.5',
      ['10.0.0.0/8'],
    )
    expect(wrapped.headers.get(FORWARDED_FOR_HEADER)).toBe(
      '203.0.113.9, ::ffff:10.0.0.5',
    )
    expect(await wrapped.text()).toBe('{"email":"a@example.com"}')
  })

  test('replaces a client-sent chain with the peer when no proxies are trusted', () => {
    expect(
      withClientIp(
        request({ [FORWARDED_FOR_HEADER]: '203.0.113.9' }),
        '192.168.1.7',
        [],
      ).headers.get(FORWARDED_FOR_HEADER),
    ).toBe('192.168.1.7')
  })

  test('leaves the request alone without a peer address', () => {
    const original = request()
    expect(withClientIp(original, undefined, [])).toBe(original)
  })
})
