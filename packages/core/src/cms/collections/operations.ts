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

export const CollectionGridItemsQuery = graphql(`
  query CollectionGridItems(
    $collection: String!
    $withItemTitles: Boolean!
    $sort: String
    $desc: Boolean
    $search: String
    $after: UUID
    $first: Int
  ) {
    collectionItemsList(
      pCollection: $collection
      pPublished: false
      pSort: $sort
      pDesc: $desc
      pSearch: $search
      pAfter: $after
      pFirst: $first
    ) {
      ...ContentCollectionItem
      draftData
      referencedItemTitles @include(if: $withItemTitles)
    }
  }
`)

export const CollectionItemCountQuery = graphql(`
  query CollectionItemCount($name: String!) {
    collectionByName(name: $name) {
      rowId
      itemCount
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
