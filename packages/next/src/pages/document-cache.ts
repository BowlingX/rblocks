import type { FetchedDocument, FetchOptions } from '@rblocks/core/cms/static'

import { fetchedDocumentCacheTags } from '@rblocks/core/cms/static'
import { cacheLife, cacheTag } from 'next/cache'

import { publishedContentSource } from '../content/source.js'
import { CMS_UNREACHABLE, readPublished } from '../published-read.js'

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

export async function resolvePublishedDocument(
  kind: 'page' | 'symbol',
  fetch: PublishedFetch,
): Promise<ResolvedDocument> {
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
}
