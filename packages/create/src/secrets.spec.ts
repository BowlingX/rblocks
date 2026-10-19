import { describe, expect, test } from 'vitest'

import { generateSecrets } from './secrets.ts'

describe('secrets', () => {
  test('generates url-safe tokens, hex keys and alphanumeric passwords', () => {
    const secrets = generateSecrets()
    expect(secrets['BETTER_AUTH_SECRET']).toMatch(/^[A-Za-z0-9_-]{43}$/u)
    expect(secrets['IMGPROXY_KEY']).toMatch(/^[0-9a-f]{64}$/u)
    expect(secrets['S3_SECRET_ACCESS_KEY']).toMatch(/^[A-Za-z0-9]{40}$/u)
  })

  test('generates every secret the compose stack needs, all distinct', () => {
    const secrets = generateSecrets()
    expect(Object.keys(secrets).toSorted()).toEqual([
      'BETTER_AUTH_SECRET',
      'BLOCKS_MCP_APP_SECRET',
      'BLOCKS_PREVIEW_SECRET',
      'BLOCKS_REVALIDATE_SECRET',
      'DB_CLIENT_PASSWORD',
      'DB_OWNER_PASSWORD',
      'IMGPROXY_KEY',
      'IMGPROXY_SALT',
      'POSTGRES_PASSWORD',
      'S3_ACCESS_KEY_ID',
      'S3_SECRET_ACCESS_KEY',
    ])
    expect(new Set(Object.values(secrets)).size).toBe(11)
    for (const value of Object.values(secrets)) {
      expect(value.length).toBeGreaterThanOrEqual(16)
    }
  })
})
