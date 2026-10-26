import { createServiceTokenClient } from '@rblocks/core/cms/publish'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@rblocks/core/cms/publish', () => ({
  createServiceTokenClient: vi.fn(() => ({})),
}))

describe('service token clients', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('bind their tokens to BLOCKS_BASE_URL when the API is reached internally', async () => {
    vi.stubEnv('BLOCKS_BASE_URL', 'https://cms.example.com')
    vi.stubEnv(
      'BLOCKS_GRAPHQL_URL',
      'http://backend.railway.internal:9005/api/graphql',
    )
    vi.stubEnv(
      'BLOCKS_AUTH_URL',
      'http://backend.railway.internal:9005/api/auth',
    )
    const { draftTokenClient, schemaSyncTokenClient, serviceTokenClient } =
      await import('./server.js')
    serviceTokenClient()
    draftTokenClient()
    schemaSyncTokenClient()
    expect(
      vi
        .mocked(createServiceTokenClient)
        .mock.calls.map(([options]) => [options.scope, options.resource]),
    ).toEqual([
      ['content:read_published', 'https://cms.example.com'],
      ['content:read', 'https://cms.example.com'],
      ['schema:sync', 'https://cms.example.com'],
    ])
  })
})
