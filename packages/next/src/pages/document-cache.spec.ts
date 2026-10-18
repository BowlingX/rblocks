import type { FetchedDocument } from '@rblocks/core/cms/static'

import { cacheLife, cacheTag } from 'next/cache'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { publishedContentSource } from '#content/source.js'
import {
  PublishedDocumentUnavailableError,
  resolvePublishedDocument,
} from '#pages/document-cache.js'

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))
vi.mock('#env.js', () => ({
  isProductionBuild: () =>
    process.env['NEXT_PHASE'] === 'phase-production-build',
  parseEnv: () => ({ BLOCKS_GRAPHQL_URL: 'http://cms.test/graphql' }),
}))
vi.mock('#server.js', () => ({
  serviceTokenClient: () => ({ getAccessToken: vi.fn(), invalidate: vi.fn() }),
}))

function fetched(): FetchedDocument {
  return {
    variant: {
      id: 'v1',
      rowId: 'variant-1',
      documentId: 'document-1',
      slugPath: 'about',
      displayName: 'About',
    },
    inlinedSymbolIds: ['navigation', 'footer'],
  } as unknown as FetchedDocument
}

describe('resolvePublishedDocument', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('passes the published content source to the fetch and tags a hit', async () => {
    const fetch = vi.fn().mockResolvedValue(fetched())
    const resolved = await resolvePublishedDocument('page', 'about', fetch)
    expect(fetch).toHaveBeenCalledWith(publishedContentSource)
    expect(resolved).toMatchObject({ kind: 'found' })
    expect(vi.mocked(cacheTag).mock.calls.flat()).toEqual([
      'page:about',
      'variant:variant-1',
      'symbol:navigation',
      'symbol:footer',
    ])
    expect(cacheLife).not.toHaveBeenCalled()
  })

  it('caches an absent document briefly', async () => {
    const resolved = await resolvePublishedDocument(
      'symbol',
      'navigation',
      () => Promise.resolve(null),
    )
    expect(resolved).toEqual({ kind: 'notfound' })
    expect(cacheLife).toHaveBeenCalledWith('cms-absent')
    expect(cacheTag).toHaveBeenCalledWith('symbol-slug:navigation')
  })

  it('registers subtree dependencies and the symbol document tag', async () => {
    await resolvePublishedDocument('page', 'blog/posts/hello', () =>
      Promise.resolve(fetched()),
    )
    expect(cacheTag).toHaveBeenCalledWith(
      'page:blog/posts/hello',
      'subtree:blog',
      'subtree:blog/posts',
    )
    await resolvePublishedDocument('symbol', 'navigation', () =>
      Promise.resolve(fetched()),
    )
    expect(cacheTag).toHaveBeenCalledWith(
      'variant:variant-1',
      'symbol:navigation',
      'symbol:footer',
      'symbol:document-1',
    )
  })

  it('fails loudly outside a production build', async () => {
    await expect(
      resolvePublishedDocument('page', 'about', () =>
        Promise.reject(new Error('down')),
      ),
    ).rejects.toBeInstanceOf(PublishedDocumentUnavailableError)
  })

  it('degrades instead of failing during a production build', async () => {
    vi.stubEnv('NEXT_PHASE', 'phase-production-build')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const resolved = await resolvePublishedDocument('page', 'about', () =>
      Promise.reject(new Error('down')),
    )
    expect(resolved).toEqual({ kind: 'notfound' })
    expect(cacheLife).toHaveBeenCalledWith('cms-unreachable')
  })
})
