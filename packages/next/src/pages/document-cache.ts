import type { FetchedDocument } from '@rblocks/core/cms/static'

import {
  fetchedDocumentCacheTags,
  secondsUntilNextWindowFlip,
} from '@rblocks/core/cms/static'
import { cacheLife, cacheTag } from 'next/cache'

import type { CacheProfile } from '../cache-life.js'

import { isProductionBuild, parseEnv } from '../env.js'
import { serviceTokenClient } from '../server.js'

export type DocumentCacheLife = CacheProfile | 'max' | { revalidate: number }

export type ResolvedDocument =
  | { kind: 'notfound'; life: DocumentCacheLife }
  | { kind: 'found'; data: FetchedDocument; life: DocumentCacheLife }

export interface PublishedFetchOptions {
  authToken: string
  endpoint: string
}

type PublishedFetch = (
  options: PublishedFetchOptions,
) => Promise<FetchedDocument | null>

export class PublishedDocumentUnavailableError extends Error {
  constructor(cause: unknown) {
    super('Failed to load published document from the CMS')
    this.name = 'PublishedDocumentUnavailableError'
    this.cause = cause
  }
}

const FAILED = Symbol('failed')

async function loadPublishedDocument(
  fetch: PublishedFetch,
): Promise<FetchedDocument | null | typeof FAILED> {
  try {
    const authToken = await serviceTokenClient().getAccessToken()
    return await fetch({ authToken, endpoint: parseEnv().BLOCKS_GRAPHQL_URL })
  } catch (err) {
    if (!isProductionBuild()) throw new PublishedDocumentUnavailableError(err)
    console.error(
      '[rblocks] CMS unreachable during build, prerendering degraded:',
      err,
    )
    return FAILED
  }
}

export async function resolvePublishedDocument(
  kind: 'page' | 'symbol',
  fetch: PublishedFetch,
): Promise<ResolvedDocument> {
  const fetched = await loadPublishedDocument(fetch)
  if (fetched === FAILED)
    return resolvedWith({ kind: 'notfound', life: 'cms-unreachable' })
  if (!fetched) return resolvedWith({ kind: 'notfound', life: 'cms-absent' })

  cacheTag(...fetchedDocumentCacheTags(fetched, kind))
  const seconds = secondsUntilNextWindowFlip(fetched.variant, new Date())
  return resolvedWith({
    kind: 'found',
    data: fetched,
    life: seconds === null ? 'max' : { revalidate: seconds },
  })
}

export function applyDocumentCacheLife(life: DocumentCacheLife) {
  switch (life) {
    case 'cms-unreachable':
      return cacheLife('cms-unreachable')
    case 'cms-absent':
      return cacheLife('cms-absent')
    case 'cms-degraded':
      return cacheLife('cms-degraded')
    case 'max':
      return cacheLife('max')
    default:
      return cacheLife(life)
  }
}

function resolvedWith<T extends ResolvedDocument>(resolved: T) {
  applyDocumentCacheLife(resolved.life)
  return resolved
}
