import { graphql } from '#gql'

export const FetchPreviewSnapshotQuery = graphql(`
  query FetchPreviewSnapshot(
    $documentId: UUID!
    $context: DocumentVariantContextInput
    $published: Boolean
    $publishedSymbols: Boolean
  ) {
    document(rowId: $documentId) {
      rowId
      resolvedDocument(
        context: $context
        published: $published
        publishedSymbols: $publishedSymbols
      )
    }
  }
`)
