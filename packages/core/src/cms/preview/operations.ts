import { graphql } from '#gql'

export const FetchPreviewSnapshotQuery = graphql(`
  query FetchPreviewSnapshot(
    $documentId: UUID!
    $variantId: UUID!
    $at: Datetime
  ) {
    document(rowId: $documentId) {
      rowId
      resolvedDocument(variantId: $variantId, at: $at)
    }
  }
`)

export const FetchActiveVariantAtQuery = graphql(`
  query FetchActiveVariantAt($documentId: UUID!, $at: Datetime) {
    resolveActiveVariant(pDocumentId: $documentId, pAt: $at) {
      rowId
    }
  }
`)
