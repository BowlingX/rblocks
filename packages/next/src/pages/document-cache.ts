import type { FetchedDocument, FetchOptions } from '@rblocks/core/cms/static'

import {
  fetchedDocumentCacheTags,
  slugCacheTags,
  symbolSlugCacheTag,
} from '@rblocks/core/cms/static'
import { withSpan } from '@rblocks/core/observability'
import { cacheLife } from 'next/cache'

import { cacheTag } from '#cache-tags.js'
import { publishedContentSource } from '#content/source.js'
import { CMS_UNREACHABLE, readPublished } from '#published-read.js'

export type ResolvedDocument =
  | { kind: 'notfound' }
  | { kind: 'found'; data: FetchedDocument }

type PublishedFetch = (
  options: Pick<FetchOptions, 'endpoint' | 'tokens'>,
) => Promise<FetchedDocument | null>

export class PublishedDocumentUnavailableError extends Error {
  constructor(cause: unknown) {
    super('Failed to load published document from the CMS', { cause })
    this.name = 'PublishedDocumentUnavailableError'
  }
}

function loadPublishedDocument(fetch: PublishedFetch) {
  return readPublished('prerendering', async () => {
    try {
      return await fetch(publishedContentSource)
    } catch (err) {
      throw new PublishedDocumentUnavailableError(err)
    }
  })
}

export function resolvePublishedDocument(
  kind: 'page' | 'symbol',
  slug: string,
  fetch: PublishedFetch,
): Promise<ResolvedDocument> {
  return withSpan<ResolvedDocument>(
    'rblocks.cache.fill',
    {
      'rblocks.cache.name': 'published-document',
      'rblocks.document.kind': kind,
      'rblocks.document.slug': slug,
    },
    async () => {
      cacheTag(
        ...(kind === 'page' ? slugCacheTags(slug) : [symbolSlugCacheTag(slug)]),
      )
      const fetched = await loadPublishedDocument(fetch)
      if (fetched === CMS_UNREACHABLE) {
        cacheLife('cms-unreachable')
        return { kind: 'notfound' }
      }
      if (!fetched) {
        cacheLife('cms-absent')
        return { kind: 'notfound' }
      }
      cacheTag(...fetchedDocumentCacheTags(fetched, kind))
      return { kind: 'found', data: fetched }
    },
  )
}
