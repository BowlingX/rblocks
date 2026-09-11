import { describe, expect, test } from 'vitest'

import { RedirectUriError, validateRedirectUris } from './redirect-uris.js'

const expectRejected = (uri: string, type: 'web' | 'native') =>
  expect(() => validateRedirectUris([uri], type)).toThrow(RedirectUriError)

describe('validateRedirectUris', () => {
  test('requires at least one URI', () => {
    expect(() => validateRedirectUris([], 'web')).toThrow(RedirectUriError)
  })

  test('web clients need https off the loopback', () => {
    expect(() =>
      validateRedirectUris(['https://app.example.com/callback'], 'web'),
    ).not.toThrow()
    expectRejected('http://app.example.com/callback', 'web')
    expectRejected('https://localhost:3000/callback', 'web')
    expectRejected('https://127.0.0.1/callback', 'web')
  })

  test('native clients may use loopback http or a private-use scheme', () => {
    expect(() =>
      validateRedirectUris(
        ['http://127.0.0.1:1234/callback', 'com.example.app:/callback'],
        'native',
      ),
    ).not.toThrow()
    expectRejected('http://app.example.com/callback', 'native')
    expectRejected('https://localhost/callback', 'native')
    expectRejected('myapp:/callback', 'native')
    expectRejected('javascript:alert(1)', 'native')
  })

  test('refuses fragments, credentials and malformed URLs', () => {
    expectRejected('https://app.example.com/callback#token', 'web')
    expectRejected('https://user:pw@app.example.com/callback', 'web')
    expectRejected('not a url', 'web')
  })
})
