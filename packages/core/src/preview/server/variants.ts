import type { ContentSource } from '#content/source.js'

import {
  FetchDocumentVariantsQuery,
  DocumentVariantFragment,
} from '#cms/document-variants/operations.js'
import { byOrderIndexAsc } from '#cms/document-variants/variant-order.js'
import { contentRequest } from '#content/source.js'
import { useFragment } from '#gql/fragment-masking.js'

/** Reads through an uncached draft source; variant names never enter published caches. */
export async function fetchPreviewVariants(
  source: ContentSource,
  documentId: string,
) {
  const data = await contentRequest(source, FetchDocumentVariantsQuery, {
    documentId,
  })
  return (data.documentVariants?.nodes ?? [])
    .flatMap((node) =>
      node ? [useFragment(DocumentVariantFragment, node)] : [],
    )
    .toSorted(byOrderIndexAsc)
    .map((variant) => ({ id: variant.rowId, name: variant.displayName }))
}
