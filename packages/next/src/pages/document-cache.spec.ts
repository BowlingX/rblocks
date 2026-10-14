import type { FetchedDocument } from '@rblocks/core/cms/static'

import { GraphQLRequestError } from '@rblocks/core/cms'
import { cacheLife, cacheTag } from 'next/cache'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  PublishedDocumentUnavailableError,
  resolvePublishedDocument,
} from './document-cache.js'

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))
vi.mock('../env.js', () => ({
  isProductionBuild: () =>
    process.env['NEXT_PHASE'] === 'phase-production-build',
  parseEnv: () => ({ BLOCKS_GRAPHQL_URL: 'http://cms.test/graphql' }),
}))
const tokens = vi.hoisted(() => {
  let issued = 0
  return {
    getAccessToken: () => Promise.resolve(issued === 0 ? 'token' : 'fresh'),
    invalidate: () => {
      issued += 1
    },
    reset: () => {
      issued = 0
    },
  }
})

vi.mock('../server.js', () => ({ serviceTokenClient: () => tokens }))

function fetched(): FetchedDocument {
  return {
    variant: {
      id: 'v1',
      slugPath: 'about',
      displayName: 'About',
    },
    inlinedSymbolIds: [],
  } as unknown as FetchedDocument
}

describe('resolvePublishedDocument', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    tokens.reset()
  })

  it('passes the service token and endpoint to the fetch and tags a hit', async () => {
    const fetch = vi.fn().mockResolvedValue(fetched())
    const resolved = await resolvePublishedDocument('page', fetch)
    expect(fetch).toHaveBeenCalledWith({
      authToken: 'token',
      endpoint: 'http://cms.test/graphql',
    })
    expect(resolved).toMatchObject({ kind: 'found' })
    expect(cacheTag).toHaveBeenCalled()
    expect(cacheLife).not.toHaveBeenCalled()
  })

  it('fetches once more with a fresh token when the API refuses the cached one', async () => {
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(
        new GraphQLRequestError('Invalid or expired access token', 401, []),
      )
      .mockResolvedValue(fetched())
    const resolved = await resolvePublishedDocument('page', fetch)
    expect(fetch).toHaveBeenLastCalledWith({
      authToken: 'fresh',
      endpoint: 'http://cms.test/graphql',
    })
    expect(resolved).toMatchObject({ kind: 'found' })
  })

  it('caches an absent document briefly', async () => {
    const resolved = await resolvePublishedDocument('symbol', () =>
      Promise.resolve(null),
    )
    expect(resolved).toEqual({ kind: 'notfound' })
    expect(cacheLife).toHaveBeenCalledWith('cms-absent')
  })

  it('fails loudly outside a production build', async () => {
    await expect(
      resolvePublishedDocument('page', () => Promise.reject(new Error('down'))),
    ).rejects.toBeInstanceOf(PublishedDocumentUnavailableError)
  })

  it('degrades instead of failing during a production build', async () => {
    vi.stubEnv('NEXT_PHASE', 'phase-production-build')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const resolved = await resolvePublishedDocument('page', () =>
      Promise.reject(new Error('down')),
    )
    expect(resolved).toEqual({ kind: 'notfound' })
    expect(cacheLife).toHaveBeenCalledWith('cms-unreachable')
  })
})
