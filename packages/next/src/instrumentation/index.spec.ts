import { registerCacheInvalidations } from '@rblocks/core/cms/cache-invalidation'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createRegister } from '#instrumentation/index.js'
import { registerTelemetry } from '#instrumentation/telemetry.js'

vi.mock('#instrumentation/telemetry.js', () => ({ registerTelemetry: vi.fn() }))

vi.mock('@rblocks/core/cms/cache-invalidation', () => ({
  registerCacheInvalidations: vi.fn(),
}))

describe('createRegister', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_RUNTIME', 'nodejs')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.clearAllMocks()
  })

  it('does nothing outside the node runtime', async () => {
    vi.stubEnv('NEXT_RUNTIME', 'edge')
    await createRegister()()
    expect(registerCacheInvalidations).not.toHaveBeenCalled()
    expect(registerTelemetry).not.toHaveBeenCalled()
  })

  it("posts invalidations to this instance's own port, or the configured instance URL", async () => {
    vi.stubEnv('BLOCKS_SELF_URL', 'https://example.com')
    vi.stubEnv('PORT', '4123')
    await createRegister({ paths: { api: '/api/cms' } })()
    expect(
      vi.mocked(registerTelemetry).mock.invocationCallOrder[0],
    ).toBeLessThan(
      vi.mocked(registerCacheInvalidations).mock.invocationCallOrder[0]!,
    )
    vi.stubEnv('BLOCKS_INSTANCE_URL', 'https://10.0.0.7:8443')
    await createRegister({ paths: { api: '/api/cms' } })()
    expect(
      vi
        .mocked(registerCacheInvalidations)
        .mock.calls.map(([options]) => options.revalidateUrl),
    ).toEqual([
      'http://127.0.0.1:4123/api/cms/revalidate',
      'https://10.0.0.7:8443/api/cms/revalidate',
    ])
  })

  it('binds its tokens to BLOCKS_BASE_URL while subscribing over an internal URL', async () => {
    vi.stubEnv('BLOCKS_BASE_URL', 'https://cms.example.com')
    vi.stubEnv(
      'BLOCKS_GRAPHQL_URL',
      'http://backend.railway.internal:9005/api/graphql',
    )
    await createRegister()()
    expect(registerCacheInvalidations).toHaveBeenCalledWith(
      expect.objectContaining({
        graphqlUrl: 'http://backend.railway.internal:9005/api/graphql',
        resource: 'https://cms.example.com',
      }),
    )
  })

  it('loads the app after subscribing so its schema syncs at startup', async () => {
    const app = vi.fn(async () => ({}))
    await createRegister({ app })()
    expect(app).toHaveBeenCalledOnce()
    expect(
      vi.mocked(registerCacheInvalidations).mock.invocationCallOrder[0],
    ).toBeLessThan(app.mock.invocationCallOrder[0]!)
  })

  it('leaves loading the app to the first request in development', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    const app = vi.fn(async () => ({}))
    await createRegister({ app })()
    expect(app).not.toHaveBeenCalled()
  })

  it('starts the server when the app fails to load', async () => {
    const app = vi.fn(() => Promise.reject(new Error('broken registry')))
    await expect(createRegister({ app })()).resolves.toBeUndefined()
    expect(app).toHaveBeenCalledOnce()
  })

  it('keeps telemetry without cache invalidations when they are off', async () => {
    vi.stubEnv('BLOCKS_CACHE_INVALIDATION', 'off')
    await createRegister()()
    expect(registerTelemetry).toHaveBeenCalledOnce()
    expect(registerCacheInvalidations).not.toHaveBeenCalled()
  })
})
