import { graphql } from '#gql'

export const ContentCollectionItemFragment = graphql(`
  fragment ContentCollectionItem on CollectionItem {
    rowId
    revision
    status
    orderIndex
    createdAt
    updatedAt
    publishedAt
  }
`)

export const ContentCollectionItemsQuery = graphql(`
  query ContentCollectionItems(
    $collection: String!
    $published: Boolean!
    $filter: JSON
    $sort: String
    $desc: Boolean
    $search: String
    $after: UUID
    $first: Int
    $fields: [String]
    $expand: [String]
    $withExpand: Boolean! = false
  ) {
    collectionItemsList(
      pCollection: $collection
      pPublished: $published
      pFilter: $filter
      pSort: $sort
      pDesc: $desc
      pSearch: $search
      pAfter: $after
      pFirst: $first
    ) {
      ...ContentCollectionItem
      liveData(pFields: $fields) @include(if: $published)
      draftData(pFields: $fields) @skip(if: $published)
      referencedItemsList(pFields: $expand, pPublished: $published)
        @include(if: $withExpand) {
        ...ContentCollectionItem
        liveData @include(if: $published)
        draftData @skip(if: $published)
      }
    }
  }
`)

export const ContentCollectionItemsBatchQuery = graphql(`
  query ContentCollectionItemsBatch(
    $queries: [CollectionItemsRead!]!
    $published: Boolean!
    $fields: [String]
    $expand: [String]
    $withExpand: Boolean! = false
  ) {
    collectionItemsBatch(queries: $queries, published: $published) {
      items {
        ...ContentCollectionItem
        liveData(pFields: $fields) @include(if: $published)
        draftData(pFields: $fields) @skip(if: $published)
        referencedItemsList(pFields: $expand, pPublished: $published)
          @include(if: $withExpand) {
          ...ContentCollectionItem
          liveData @include(if: $published)
          draftData @skip(if: $published)
        }
      }
    }
  }
`)

export const ContentCollectionItemsCountQuery = graphql(`
  query ContentCollectionItemsCount(
    $collection: String!
    $published: Boolean!
    $filter: JSON
    $search: String
    $cap: Int
  ) {
    collectionItemsCount(
      pCollection: $collection
      pPublished: $published
      pFilter: $filter
      pSearch: $search
      pCap: $cap
    )
  }
`)

export const ContentCreateCollectionItemMutation = graphql(`
  mutation ContentCreateCollectionItem(
    $collection: String!
    $data: JSON!
    $orderIndex: String
  ) {
    item: createCollectionItem(
      input: {
        pCollection: $collection
        pData: $data
        pOrderIndex: $orderIndex
      }
    ) {
      result {
        ...ContentCollectionItem
        draftData
      }
    }
  }
`)

export const ContentUpdateCollectionItemMutation = graphql(`
  mutation ContentUpdateCollectionItem(
    $id: UUID!
    $data: JSON!
    $revision: Int!
  ) {
    item: updateCollectionItem(
      input: { pId: $id, pData: $data, pRevision: $revision }
    ) {
      result {
        ...ContentCollectionItem
        draftData
      }
    }
  }
`)

export const ContentDeleteCollectionItemMutation = graphql(`
  mutation ContentDeleteCollectionItem($id: UUID!, $revision: Int!) {
    item: deleteCollectionItem(input: { pId: $id, pRevision: $revision }) {
      result {
        ...ContentCollectionItem
        draftData
      }
    }
  }
`)

export const ContentRestoreCollectionItemMutation = graphql(`
  mutation ContentRestoreCollectionItem(
    $id: UUID!
    $revision: Int!
    $data: JSON
  ) {
    item: restoreCollectionItem(
      input: { pId: $id, pRevision: $revision, pData: $data }
    ) {
      result {
        ...ContentCollectionItem
        draftData
      }
    }
  }
`)

export const ContentMoveCollectionItemMutation = graphql(`
  mutation ContentMoveCollectionItem($id: UUID!, $orderIndex: String!) {
    item: moveCollectionItem(input: { pId: $id, pOrderIndex: $orderIndex }) {
      result {
        ...ContentCollectionItem
        draftData
      }
    }
  }
`)

export const ContentUnpublishCollectionItemMutation = graphql(`
  mutation ContentUnpublishCollectionItem($id: UUID!) {
    queueCollectionItemUnpublish(input: { pId: $id }) {
      result {
        rowId
      }
    }
  }
`)

export const ContentImportCollectionItemsMutation = graphql(`
  mutation ContentImportCollectionItems($collection: String!, $items: JSON!) {
    importCollectionItems(input: { pCollection: $collection, pItems: $items }) {
      result
    }
  }
`)

export const ContentCollectionChangedSubscription = graphql(`
  subscription ContentCollectionChanged {
    collectionChanged {
      collection {
        rowId
        name
      }
    }
  }
`)
