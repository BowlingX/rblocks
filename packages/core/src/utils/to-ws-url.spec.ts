import { describe, expect, test } from 'vitest'

import { toWsUrl } from './to-ws-url.js'

describe('toWsUrl', () => {
  test('maps https to wss', () => {
    expect(toWsUrl('https://api.example.com/api/graphql')).toBe(
      'wss://api.example.com/api/graphql',
    )
  })

  test('maps http to ws', () => {
    expect(toWsUrl('http://localhost:9005/api/graphql')).toBe(
      'ws://localhost:9005/api/graphql',
    )
  })

  test('resolves a relative url against window.location', () => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    expect(toWsUrl('/api/graphql')).toBe(
      `${proto}//${window.location.host}/api/graphql`,
    )
  })
})
