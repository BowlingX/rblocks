import type { DocumentQuery, Page } from '@rblocks/core/content'

import { createDocumentResolver } from '@rblocks/core/cms/resolvers'
import { createDocumentBatchReader } from '@rblocks/core/content'
import { DOCUMENTS_RESOLVER_NAME } from '@rblocks/core/schema'

import { appById } from '#apps.js'
import { listingTags } from '#content/documents.js'
import {
  declaredFor,
  propsConfigOf,
  cacheBatch,
  readCached,
} from '#content/read.js'
import { publishedContentSource } from '#content/source.js'

export async function cachedDocumentQueries(
  appId: string,
  queries: readonly DocumentQuery[],
): Promise<PromiseSettledResult<Page<unknown>>[]> {
  'use cache'
  const { documentTypeRegistry } = appById(appId)
  const tags = [
    ...new Set(
      queries.flatMap((query) => listingTags(documentTypeRegistry, query)),
    ),
  ]
  return await cacheBatch('documents', tags, () =>
    createDocumentBatchReader(
      publishedContentSource,
      documentTypeRegistry,
    )(queries),
  )
}

/** Resolves the app's declared document fields from cached live reads. */
export function documentQueryResolver(appId: string) {
  return createDocumentResolver({
    documentTypes: () => appById(appId).documentTypeRegistry,
    read: (queries) =>
      readCached('documents', 'batch', () =>
        cachedDocumentQueries(appId, queries),
      ) as never,
    props: propsConfigOf(appId, 'pages of a document field'),
    declared: (config) =>
      declaredFor(appById(appId), DOCUMENTS_RESOLVER_NAME)(config),
  })
}
