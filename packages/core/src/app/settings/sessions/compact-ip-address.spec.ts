import { describe, expect, test } from 'vitest'

import { compactIpAddress } from './compact-ip-address.js'

describe('compactIpAddress', () => {
  test('keeps IPv4 as is', () => {
    expect(compactIpAddress('203.0.113.7')).toBe('203.0.113.7')
  })

  test('drops leading zeros and folds the longest zero run', () => {
    expect(compactIpAddress('2001:0db8:0000:0000:0000:0000:0000:0000')).toBe(
      '2001:db8::',
    )
    expect(compactIpAddress('0000:0000:0000:0000:0000:0000:0000:0001')).toBe(
      '::1',
    )
    expect(compactIpAddress('2001:0db8:0000:0001:0000:0000:0000:0001')).toBe(
      '2001:db8:0:1::1',
    )
  })

  test('treats a missing or all-zero address as unknown', () => {
    expect(compactIpAddress('')).toBeNull()
    expect(
      compactIpAddress('0000:0000:0000:0000:0000:0000:0000:0000'),
    ).toBeNull()
  })

  test('leaves a single zero group in place', () => {
    expect(compactIpAddress('2001:0db8:0000:0001:0002:0003:0004:0005')).toBe(
      '2001:db8:0:1:2:3:4:5',
    )
  })
})
