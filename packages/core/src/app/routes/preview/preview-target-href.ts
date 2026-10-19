import type { PreviewContext } from '#preview'
import type { CollectionSchema } from '#schema/collection.js'
import type { DocumentHrefResolver } from '#tiptap/renderers'

import { variantContextInput } from '#cms/static/variant-context.js'
import { createCollectionClient } from '#content'
import {
  ContentDocumentItemFragment,
  ContentDocumentItemsBatchQuery,
} from '#content/documents/operations.js'
import { pagingVariables } from '#content/paging.js'
import { type ContentSource, contentRequest } from '#content/source.js'
import { documentHref, linkMarker } from '#fields'
import { useFragment as unmask } from '#gql/fragment-masking.js'

export type SitePreviewTarget =
  | { documentId: string }
  | { collection: CollectionSchema; itemId: string }

/** Resolve the saved draft/live address without requiring document metadata to fit a schema. */
export async function previewTargetHref(
  source: ContentSource,
  target: SitePreviewTarget,
  live: boolean,
  context?: PreviewContext,
  resolveDocumentHref: DocumentHrefResolver = documentHref,
) {
  if ('collection' in target) {
    const item = await createCollectionClient(target.collection, source, {
      drafts: !live,
    }).get(target.itemId)
    return item ? (target.collection.previewUrl?.(item) ?? null) : null
  }
  const data = await contentRequest(source, ContentDocumentItemsBatchQuery, {
    queries: [
      {
        ...pagingVariables({ where: { $id: target.documentId }, first: 1 }),
        fields: [],
        context: variantContextInput(live ? undefined : context),
      },
    ],
    published: live,
    ancestors: false,
  })
  const row = data.documentItemsBatch[0]?.items?.[0]
  if (!row) return null
  const page = unmask(ContentDocumentItemFragment, row)
  return resolveDocumentHref(linkMarker(page.rowId, page.slugPath))
}
