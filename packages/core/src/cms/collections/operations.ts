import { graphql } from '#gql'

export const CollectionItemQuery = graphql(`
  query CollectionItem($rowId: UUID!) {
    collectionItem(rowId: $rowId) {
      ...ContentCollectionItem
      draftData
      deletedAt
    }
  }
`)

export const CollectionCountsQuery = graphql(`
  query CollectionCounts {
    collections {
      nodes {
        rowId
        name
        itemCount
      }
    }
  }
`)

export const ItemReferenceOptionsQuery = graphql(`
  query ItemReferenceOptions(
    $collection: String!
    $search: String
    $filter: JSON
    $first: Int
  ) {
    collectionItemsList(
      pCollection: $collection
      pPublished: false
      pSearch: $search
      pFilter: $filter
      pFirst: $first
    ) {
      rowId
      status
      draftTitle
    }
  }
`)
