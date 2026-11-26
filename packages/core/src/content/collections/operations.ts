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

export const ContentCollectionItemReadFragment = graphql(`
  fragment ContentCollectionItemRead on CollectionItem {
    ...ContentCollectionItem
    liveData @include(if: $published)
    draftData @skip(if: $published)
    orderKey(pPublished: $published)
    treePath(pPublished: $published)
    slugPath(pPublished: $published)
  }
`)

export const ContentCollectionPageItemFragment = graphql(`
  fragment ContentCollectionPageItem on CollectionItem {
    ...ContentCollectionItem
    liveData(pFields: $fields) @include(if: $published)
    draftData(pFields: $fields) @skip(if: $published)
    orderKey(pPublished: $published)
    treePath(pPublished: $published)
    slugPath(pPublished: $published)
    ancestorsList(pPublished: $published) @include(if: $withAncestors) {
      ...ContentCollectionItem
      liveData(pFields: $fields) @include(if: $published)
      draftData(pFields: $fields) @skip(if: $published)
      orderKey(pPublished: $published)
      treePath(pPublished: $published)
      slugPath(pPublished: $published)
    }
    referencedItemsList(pExpand: $expand, pPublished: $published)
      @include(if: $withExpand) {
      ...ContentCollectionItemRead
      ancestorsList(pPublished: $published)
        @include(if: $withReferencedAncestors) {
        ...ContentCollectionItemRead
      }
    }
  }
`)

export const ContentCollectionItemDraftFragment = graphql(`
  fragment ContentCollectionItemDraft on CollectionItem {
    ...ContentCollectionItem
    draftData
    orderKey
    treePath
    slugPath
  }
`)

export const ContentCollectionReferrerFragment = graphql(`
  fragment ContentCollectionReferrer on CollectionReferrer {
    item {
      ...ContentCollectionItem
      orderKey(pPublished: $published)
      treePath(pPublished: $published)
      slugPath(pPublished: $published)
    }
    data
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
    $offset: Int
    $first: Int
    $fields: [String]
    $expand: JSON
    $withExpand: Boolean! = false
    $withAncestors: Boolean! = false
    $withReferencedAncestors: Boolean! = false
    $referencedBy: [CollectionReferrersRead!]! = []
    $withReferencedBy: Boolean! = false
  ) {
    collectionItemsList(
      pCollection: $collection
      pPublished: $published
      pFilter: $filter
      pSort: $sort
      pDesc: $desc
      pSearch: $search
      pAfter: $after
      pOffset: $offset
      pFirst: $first
    ) {
      ...ContentCollectionPageItem
      referencedBy(reads: $referencedBy, published: $published)
        @include(if: $withReferencedBy) {
        referrers {
          ...ContentCollectionReferrer
        }
      }
    }
  }
`)

export const ContentCollectionItemsBatchQuery = graphql(`
  query ContentCollectionItemsBatch(
    $queries: [CollectionItemsRead!]!
    $published: Boolean!
    $fields: [String]
    $expand: JSON
    $withExpand: Boolean! = false
    $withAncestors: Boolean! = false
    $withReferencedAncestors: Boolean! = false
  ) {
    collectionItemsBatch(queries: $queries, published: $published) {
      items {
        ...ContentCollectionPageItem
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
    $read: Boolean! = true
  ) {
    item: createCollectionItem(
      input: {
        pCollection: $collection
        pData: $data
        pOrderIndex: $orderIndex
      }
    ) {
      result {
        rowId
        revision
        ...ContentCollectionItemDraft @include(if: $read)
      }
    }
  }
`)

export const ContentUpdateCollectionItemMutation = graphql(`
  mutation ContentUpdateCollectionItem(
    $id: UUID!
    $data: JSON!
    $revision: Int!
    $read: Boolean! = true
  ) {
    item: updateCollectionItem(
      input: { pId: $id, pData: $data, pRevision: $revision }
    ) {
      result {
        rowId
        revision
        ...ContentCollectionItemDraft @include(if: $read)
      }
    }
  }
`)

export const ContentDeleteCollectionItemMutation = graphql(`
  mutation ContentDeleteCollectionItem(
    $id: UUID!
    $revision: Int!
    $read: Boolean! = true
  ) {
    item: deleteCollectionItem(input: { pId: $id, pRevision: $revision }) {
      result {
        rowId
        revision
        ...ContentCollectionItemDraft @include(if: $read)
      }
    }
  }
`)

export const ContentRestoreCollectionItemMutation = graphql(`
  mutation ContentRestoreCollectionItem(
    $id: UUID!
    $revision: Int!
    $data: JSON
    $parentId: UUID
    $toRoot: Boolean = false
    $read: Boolean! = true
  ) {
    item: restoreCollectionItem(
      input: {
        pId: $id
        pRevision: $revision
        pData: $data
        pTargetParentId: $parentId
        pRestoreToRoot: $toRoot
      }
    ) {
      result {
        rowId
        revision
        ...ContentCollectionItemDraft @include(if: $read)
      }
    }
  }
`)

export const ContentMoveCollectionItemMutation = graphql(`
  mutation ContentMoveCollectionItem(
    $id: UUID!
    $orderIndex: String!
    $read: Boolean! = true
  ) {
    item: moveCollectionItem(input: { pId: $id, pOrderIndex: $orderIndex }) {
      result {
        rowId
        revision
        ...ContentCollectionItemDraft @include(if: $read)
      }
    }
  }
`)

export const ContentPublishCollectionItemMutation = graphql(`
  mutation ContentPublishCollectionItem($id: UUID!) {
    queueCollectionItemPublish(input: { pId: $id }) {
      result {
        rowId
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

export const ContentPatchCollectionItemMutation = graphql(`
  mutation ContentPatchCollectionItem(
    $collection: String!
    $id: UUID!
    $data: JSON!
    $fields: [String!]!
    $revision: Int
    $read: Boolean! = true
  ) {
    item: patchCollectionItem(
      input: {
        collection: $collection
        id: $id
        data: $data
        fields: $fields
        revision: $revision
      }
    ) {
      id
      revision
      result @include(if: $read) {
        ...ContentCollectionItemDraft
      }
    }
  }
`)

export const ContentUpsertCollectionItemMutation = graphql(`
  mutation ContentUpsertCollectionItem(
    $collection: String!
    $key: String!
    $data: JSON!
    $fields: [String!]!
    $read: Boolean! = true
  ) {
    item: upsertCollectionItem(
      input: {
        collection: $collection
        key: $key
        data: $data
        fields: $fields
      }
    ) {
      id
      revision
      created
      result @include(if: $read) {
        ...ContentCollectionItemDraft
      }
    }
  }
`)

export const ContentImportCollectionItemsMutation = graphql(`
  mutation ContentImportCollectionItems(
    $collection: String!
    $items: JSON!
    $upsert: String
  ) {
    importCollectionItems(
      input: { collection: $collection, items: $items, upsert: $upsert }
    ) {
      ids
      created
      updated
      unchanged
    }
  }
`)

export const ContentCollectionChangedSubscription = graphql(`
  subscription ContentCollectionChanged {
    collectionChanged {
      event
      collection {
        rowId
        name
      }
      itemIds
    }
  }
`)
