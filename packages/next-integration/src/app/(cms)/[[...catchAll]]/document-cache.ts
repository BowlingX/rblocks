import type { FetchedDocument } from '@rblocks/core/cms/static'

import {
  fetchedDocumentCacheTags,
  secondsUntilNextWindowFlip,
} from '@rblocks/core/cms/static'
import { cacheLife, cacheTag } from 'next/cache'

import { serverConfig } from '@/config'
import { getServiceToken } from '@/lib/service-token'

export type ResolvedDocument =
  | { kind: 'notfound' }
  | { kind: 'found'; data: FetchedDocument }

export interface PublishedFetchOptions {
  authToken: string
  endpoint: string
}

const FAILED = Symbol('failed')

async function loadPublishedDocument(
  fetch: (options: PublishedFetchOptions) => Promise<FetchedDocument | null>,
): Promise<FetchedDocument | null | typeof FAILED> {
  try {
    const authToken = await getServiceToken()
    return await fetch({
      authToken,
      endpoint: serverConfig.BLOCKS_GRAPHQL_URL,
    })
  } catch (err) {
    console.error('[blocks] failed to load published document:', err)
    return FAILED
  }
}

export async function resolvePublishedDocument(
  kind: 'page' | 'symbol',
  fetch: (options: PublishedFetchOptions) => Promise<FetchedDocument | null>,
): Promise<ResolvedDocument> {
  const fetched = await loadPublishedDocument(fetch)
  if (fetched === FAILED) {
    cacheLife({ revalidate: 5 })
    return { kind: 'notfound' }
  }
  if (!fetched) {
    cacheLife({ revalidate: 60 })
    return { kind: 'notfound' }
  }

  cacheTag(...fetchedDocumentCacheTags(fetched, kind))
  const seconds = secondsUntilNextWindowFlip(fetched.variant, new Date())
  if (seconds === null) cacheLife('max')
  else cacheLife({ revalidate: seconds })

  return { kind: 'found', data: fetched }
}
