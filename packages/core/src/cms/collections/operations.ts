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

export const CollectionTreeNodesQuery = graphql(`
  query CollectionTreeNodes($collection: String!, $first: Int!, $after: UUID) {
    collectionItemsList(
      pCollection: $collection
      pPublished: false
      pSort: "$tree"
      pAfter: $after
      pFirst: $first
    ) {
      rowId
      draftTitle
      status
      treePath
    }
  }
`)

export const CollectionGridItemsQuery = graphql(`
  query CollectionGridItems(
    $collection: String!
    $withReferences: Boolean!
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
      treePath
      pendingOperation
      references(condition: { inDraft: true }) @include(if: $withReferences) {
        nodes {
          rowId
          ... on ItemReference {
            item {
              rowId
              draftTitle
              deletedAt
            }
          }
          ... on DocumentLinkReference {
            document {
              ...UsageDocument
            }
          }
        }
      }
    }
  }
`)

export const DeletedCollectionItemsQuery = graphql(`
  query DeletedCollectionItems(
    $collection: String!
    $first: Int!
    $after: Cursor
  ) {
    deletedCollectionItems(
      pCollection: $collection
      first: $first
      after: $after
    ) {
      nodes {
        ...ContentCollectionItem
        draftData
        deletedAt
        deletedByUser {
          name
          image
          kind
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
      totalCount
    }
  }
`)

export const PurgeCollectionItemMutation = graphql(`
  mutation PurgeCollectionItem($id: UUID!, $revision: Int!) {
    purgeCollectionItem(input: { pId: $id, pRevision: $revision }) {
      result {
        rowId
      }
    }
  }
`)

export const EmptyCollectionTrashMutation = graphql(`
  mutation EmptyCollectionTrash($collection: String!) {
    emptyCollectionTrash(input: { pCollection: $collection }) {
      result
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
    $tree: Boolean! = false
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
      ancestorsList @include(if: $tree) {
        rowId
        draftTitle
      }
    }
  }
`)

export const CollectionItemHistoryRowFragment = graphql(`
  fragment CollectionItemHistoryRow on CollectionItemHistory {
    rowId
    action
    createdAt
    publishedByUser {
      name
      image
      kind
    }
    createdByUser {
      name
      image
      kind
    }
  }
`)

export const CollectionItemHistoryQuery = graphql(`
  query CollectionItemHistory($itemId: UUID!, $first: Int!, $after: Cursor) {
    collectionItem(rowId: $itemId) {
      rowId
      histories(
        first: $first
        after: $after
        orderBy: [CREATED_AT_DESC, ROW_ID_DESC]
      ) {
        nodes {
          ...CollectionItemHistoryRow
        }
        pageInfo {
          hasNextPage
          endCursor
        }
        totalCount
      }
    }
  }
`)

export const CollectionItemHistoryDiffQuery = graphql(`
  query CollectionItemHistoryDiff($historyId: UUID!) {
    collectionItemHistory(rowId: $historyId) {
      rowId
      createdAt
      data
      previous {
        rowId
        createdAt
        data
      }
    }
  }
`)

export const CollectionItemHistoryDataQuery = graphql(`
  query CollectionItemHistoryData($historyId: UUID!) {
    collectionItemHistory(rowId: $historyId) {
      rowId
      data
    }
  }
`)
