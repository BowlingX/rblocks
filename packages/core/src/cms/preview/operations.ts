import { graphql } from '#gql'

export const FetchPreviewSnapshotQuery = graphql(`
  query FetchPreviewSnapshot(
    $documentId: UUID!
    $variantId: UUID
    $at: Datetime
    $publishedSymbols: Boolean
  ) {
    document(rowId: $documentId) {
      rowId
      resolvedDocument(
        variantId: $variantId
        at: $at
        publishedSymbols: $publishedSymbols
      )
    }
  }
`)
