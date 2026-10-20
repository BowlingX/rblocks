import { graphql } from '#gql/gql.js'

export const CollectionsQuery = graphql(`
  query McpCollections {
    collections(first: 1000) {
      nodes {
        name
        titleField
        publishable
        sortable
        parentField
        slugField
        retiredAt
        itemCount
      }
    }
  }
`)

export const CollectionItemStateFragment = graphql(`
  fragment McpCollectionItemState on CollectionItem {
    rowId
    revision
    status
    orderIndex
    createdAt
    updatedAt
    publishedAt
    deletedAt
    draftData
    liveData
    collection {
      name
    }
  }
`)

export const CollectionItemStateQuery = graphql(`
  query McpCollectionItemState($id: UUID!) {
    collectionItem(rowId: $id) {
      ...McpCollectionItemState
    }
  }
`)

export const DeletedCollectionItemsQuery = graphql(`
  query McpDeletedCollectionItems(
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
        ...McpCollectionItemState
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`)

export const DeleteCollectionItemMutation = graphql(`
  mutation McpDeleteCollectionItem($id: UUID!, $revision: Int!) {
    deleteCollectionItem(input: { pId: $id, pRevision: $revision }) {
      result {
        revision
      }
    }
  }
`)

export const RestoreCollectionItemMutation = graphql(`
  mutation McpRestoreCollectionItem(
    $id: UUID!
    $revision: Int!
    $data: JSON
    $parentId: UUID
    $toRoot: Boolean = false
  ) {
    restoreCollectionItem(
      input: {
        pId: $id
        pRevision: $revision
        pData: $data
        pTargetParentId: $parentId
        pRestoreToRoot: $toRoot
      }
    ) {
      result {
        ...McpCollectionItemState
      }
    }
  }
`)

export const MoveCollectionItemMutation = graphql(`
  mutation McpMoveCollectionItem($id: UUID!, $orderIndex: String!) {
    moveCollectionItem(input: { pId: $id, pOrderIndex: $orderIndex }) {
      result {
        rowId
        orderIndex
      }
    }
  }
`)

export const ItemUsageCountQuery = graphql(`
  query McpItemUsageCount($itemIds: [UUID]!) {
    collectionItemUsages(pItemIds: $itemIds) {
      totalCount
    }
  }
`)
