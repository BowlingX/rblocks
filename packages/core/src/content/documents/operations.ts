import { graphql } from '#gql'

export const ContentDocumentItemFragment = graphql(`
  fragment ContentDocumentItem on DocumentItem {
    rowId
    type
    name
    slugPath
    treePath
    status
    data
    publishedAt
    createdAt
    updatedAt
    variant {
      rowId
      displayName
      startAt
      endAt
    }
  }
`)

export const ContentDocumentItemsBatchQuery = graphql(`
  query ContentDocumentItemsBatch(
    $queries: [DocumentItemsRead!]!
    $published: Boolean!
    $ancestors: Boolean!
  ) {
    documentItemsBatch(queries: $queries, published: $published) {
      items {
        ...ContentDocumentItem
        ancestorsList @include(if: $ancestors) {
          ...ContentDocumentItem
        }
      }
    }
  }
`)

export const ContentDocumentItemsCountQuery = graphql(`
  query ContentDocumentItemsCount(
    $published: Boolean!
    $context: DocumentVariantContextInput
    $filter: JSON
    $cap: Int
  ) {
    documentItemsCount(
      pPublished: $published
      pContext: $context
      pFilter: $filter
      pCap: $cap
    )
  }
`)

export const ContentDocumentIndexChangedSubscription = graphql(`
  subscription ContentDocumentIndexChanged {
    documentIndexChanged {
      event
    }
  }
`)
