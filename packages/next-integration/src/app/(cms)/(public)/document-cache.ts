import type { FetchedDocument } from '@rblocks/core/cms/static'

import {
  fetchedDocumentCacheTags,
  secondsUntilNextWindowFlip,
} from '@rblocks/core/cms/static'
import { cacheLife, cacheTag } from 'next/cache'
import { PHASE_PRODUCTION_BUILD } from 'next/constants'

import { serverConfig } from '@/config'
import { getServiceToken } from '@/lib/service-token'

export type ResolvedDocument =
  | { kind: 'notfound' }
  | { kind: 'found'; data: FetchedDocument }

export interface PublishedFetchOptions {
  authToken: string
  endpoint: string
}

class PublishedDocumentUnavailableError extends Error {
  constructor(cause: unknown) {
    super('Failed to load published document from the CMS')
    this.name = 'PublishedDocumentUnavailableError'
    this.cause = cause
  }
}

const DEGRADED_BUILD_REVALIDATE_SECONDS = 5
const ABSENT_REVALIDATE_SECONDS = 60

const FAILED = Symbol('failed')

function isProductionBuild() {
  return process.env['NEXT_PHASE'] === PHASE_PRODUCTION_BUILD
}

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
    if (!isProductionBuild()) throw new PublishedDocumentUnavailableError(err)
    console.error(
      '[blocks] CMS unreachable during build, prerendering degraded:',
      err,
    )
    return FAILED
  }
}

export async function resolvePublishedDocument(
  kind: 'page' | 'symbol',
  fetch: (options: PublishedFetchOptions) => Promise<FetchedDocument | null>,
): Promise<ResolvedDocument> {
  const fetched = await loadPublishedDocument(fetch)
  if (fetched === FAILED) {
    cacheLife({ revalidate: DEGRADED_BUILD_REVALIDATE_SECONDS })
    return { kind: 'notfound' }
  }
  if (!fetched) {
    cacheLife({ revalidate: ABSENT_REVALIDATE_SECONDS })
    return { kind: 'notfound' }
  }

  cacheTag(...fetchedDocumentCacheTags(fetched, kind))
  const seconds = secondsUntilNextWindowFlip(fetched.variant, new Date())
  if (seconds === null) cacheLife('max')
  else cacheLife({ revalidate: seconds })

  return { kind: 'found', data: fetched }
}
