import type { FetchedDocument } from '@rblocks/core/cms/static'

import { fetchedDocumentCacheTags } from '@rblocks/core/cms/static'
import { withFreshToken } from '@rblocks/core/content'
import { cacheLife, cacheTag } from 'next/cache'

import { publishedContentSource } from '../content/source.js'
import { parseEnv } from '../env.js'
import { CMS_UNREACHABLE, readPublished } from '../published-read.js'

export type ResolvedDocument =
  | { kind: 'notfound' }
  | { kind: 'found'; data: FetchedDocument }

export interface PublishedFetchOptions {
  authToken?: string
  endpoint: string
}

type PublishedFetch = (
  options: PublishedFetchOptions,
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
      return await withFreshToken(publishedContentSource.tokens, (authToken) =>
        fetch({ authToken, endpoint: parseEnv().BLOCKS_GRAPHQL_URL }),
      )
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
