import type { DocumentTypeRegistry } from '#schema/document.js'

import { readGrouped } from '../batch.js'
import { type ContentSource } from '../source.js'
import {
  createDocumentPageReader,
  type DocumentClientOptions,
  type DocumentQuery,
  readDocumentPage,
  readDocumentPages,
  readsAncestors,
} from './page-reader.js'

/** Reads the pages of several document queries in one request; after an answered failure each query is read alone, so only failing ones fail. */
export function createDocumentBatchReader(
  source: ContentSource,
  registry: DocumentTypeRegistry,
  options: DocumentClientOptions = {},
) {
  const reader = createDocumentPageReader(registry, options)
  return (queries: readonly DocumentQuery[]) =>
    readGrouped(
      queries,
      readsAncestors,
      (group, ancestors) => readDocumentPages(source, reader, group, ancestors),
      (query) => readDocumentPage(source, reader, query),
    )
}
