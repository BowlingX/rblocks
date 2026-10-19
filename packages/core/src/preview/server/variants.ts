import type { FetchedDocument } from '#cms/static/fetch.js'
import type { ContentSource } from '#content/source.js'

import {
  FetchDocumentVariantsQuery,
  DocumentVariantFragment,
} from '#cms/document-variants/operations.js'
import { contentRequest } from '#content/source.js'
import { useFragment } from '#gql/fragment-masking.js'

/** Ids of the document's variants, read through an uncached draft source. */
export async function fetchPreviewVariants(
  source: ContentSource,
  documentId: string,
) {
  const data = await contentRequest(source, FetchDocumentVariantsQuery, {
    documentId,
  })
  return (data.documentVariants?.nodes ?? []).flatMap((node) =>
    node ? [{ id: useFragment(DocumentVariantFragment, node).rowId }] : [],
  )
}

/** The toolbar's information about a draft page read with `runtime.page(slug)`. */
export function previewDocumentInfo({ variant, variants }: FetchedDocument) {
  return {
    documentId: variant.documentId,
    variantId: variant.rowId,
    variantName: variant.displayName,
    variants,
  }
}
