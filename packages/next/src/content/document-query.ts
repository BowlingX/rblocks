import type { DocumentQuery, Page } from '@rblocks/core/content'

import { createDocumentResolver } from '@rblocks/core/cms/resolvers'
import { createDocumentBatchReader } from '@rblocks/core/content'
import { DOCUMENTS_RESOLVER_NAME } from '@rblocks/core/schema'
import { cacheTag } from 'next/cache'

import { appById } from '../apps.js'
import { listingTags } from './documents.js'
import { declaredFor, propsConfigOf, settleBatch } from './read.js'
import { publishedContentSource } from './source.js'

export async function cachedDocumentQueries(
  appId: string,
  queries: readonly DocumentQuery[],
): Promise<PromiseSettledResult<Page<unknown>>[]> {
  'use cache'
  const { documentTypeRegistry } = appById(appId)
  cacheTag(
    ...new Set(
      queries.flatMap((query) => listingTags(documentTypeRegistry, query)),
    ),
  )
  return settleBatch(
    await createDocumentBatchReader(
      publishedContentSource,
      documentTypeRegistry,
    )(queries),
  )
}

/** Resolves the app's declared document fields from cached live reads. */
export function documentQueryResolver(appId: string) {
  return createDocumentResolver({
    documentTypes: () => appById(appId).documentTypeRegistry,
    read: (queries) => cachedDocumentQueries(appId, queries) as never,
    props: propsConfigOf(appId, 'pages of a document field'),
    declared: (config) =>
      declaredFor(appById(appId), DOCUMENTS_RESOLVER_NAME)(config),
  })
}
