import type { FetchedDocument } from '@rblocks/core/cms/static'

import { cacheLife, cacheTag } from 'next/cache'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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
vi.mock('../server.js', () => ({
  serviceTokenClient: () => ({
    getAccessToken: () => Promise.resolve('token'),
  }),
}))

function fetched(endAt: string | null): FetchedDocument {
  return {
    variant: {
      id: 'v1',
      slugPath: 'about',
      startAt: null,
      endAt,
      displayName: 'About',
    },
    inlinedSymbolIds: [],
    breadcrumbSlugs: [],
  } as unknown as FetchedDocument
}

describe('resolvePublishedDocument', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('passes the service token and endpoint to the fetch and tags a hit', async () => {
    const fetch = vi.fn().mockResolvedValue(fetched(null))
    const resolved = await resolvePublishedDocument('page', fetch)
    expect(fetch).toHaveBeenCalledWith({
      authToken: 'token',
      endpoint: 'http://cms.test/graphql',
    })
    expect(resolved).toMatchObject({ kind: 'found', life: 'max' })
    expect(cacheTag).toHaveBeenCalled()
    expect(cacheLife).toHaveBeenCalledWith('max')
  })

  it('revalidates when the variant window flips', async () => {
    const soon = new Date(Date.now() + 90_000).toISOString()
    await resolvePublishedDocument('page', () => Promise.resolve(fetched(soon)))
    expect(cacheLife).toHaveBeenCalledWith({ revalidate: expect.any(Number) })
  })

  it('caches an absent document briefly', async () => {
    const resolved = await resolvePublishedDocument('symbol', () =>
      Promise.resolve(null),
    )
    expect(resolved).toEqual({ kind: 'notfound', life: 'cms-absent' })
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
    expect(resolved).toEqual({ kind: 'notfound', life: 'cms-unreachable' })
    expect(cacheLife).toHaveBeenCalledWith('cms-unreachable')
  })
})
