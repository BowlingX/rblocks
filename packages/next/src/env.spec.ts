import { afterEach, describe, expect, test, vi } from 'vitest'

import { parseEnv } from './env.js'

async function envModule() {
  vi.resetModules()
  return import('./env.js')
}

describe('parseEnv', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test('falls back to the local stack', () => {
    const env = parseEnv({})
    expect(env.BLOCKS_MCP_RESOURCE).toBeUndefined()
    expect(env.BLOCKS_EDITOR_SW).toBe('off')
    expect(env.BLOCKS_MCP_APP_SECRET.length).toBeGreaterThanOrEqual(16)
  })

  test('rejects an unknown service worker mode', () => {
    expect(() => parseEnv({ BLOCKS_EDITOR_SW: 'maybe' })).toThrow(
      /BLOCKS_EDITOR_SW/u,
    )
  })

  test('requires the secrets at production runtime but not during the build', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NEXT_PHASE', 'phase-production-build')
    const building = await envModule()
    expect(
      building.parseEnv({}).BLOCKS_PREVIEW_SECRET?.length,
    ).toBeGreaterThanOrEqual(32)
    vi.stubEnv('NEXT_PHASE', '')
    const serving = await envModule()
    expect(() => serving.parseEnv({})).toThrow(/BLOCKS_/u)
    expect(() =>
      serving.parseEnv({
        BLOCKS_MCP_APP_SECRET: 'a'.repeat(16),
        BLOCKS_REVALIDATE_SECRET: 'b'.repeat(16),
        BLOCKS_MCP_CLIENT_ID: 'mcp',
        BLOCKS_MCP_CLIENT_SECRET: 'c'.repeat(16),
      }),
    ).not.toThrow()
  })
})
