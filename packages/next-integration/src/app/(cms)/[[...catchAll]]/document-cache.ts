import type { FetchedDocument } from '@rblocks/core/cms/static'

import {
  fetchedDocumentCacheTags,
  secondsUntilNextWindowFlip,
} from '@rblocks/core/cms/static'
import { cacheLife, cacheTag } from 'next/cache'

import { getServiceToken } from '@/lib/service-token'

export type ResolvedDocument =
  | { kind: 'notfound' }
  | { kind: 'found'; data: FetchedDocument }

export async function resolvePublishedDocument(
  kind: 'page' | 'symbol',
  fetch: (authToken: string) => Promise<FetchedDocument | null>,
): Promise<ResolvedDocument> {
  let authToken: string
  try {
    authToken = await getServiceToken()
  } catch (err) {
    console.error('[blocks] failed to acquire service token for render:', err)
    cacheLife({ revalidate: 5 })
    return { kind: 'notfound' }
  }

  const fetched = await fetch(authToken)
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
