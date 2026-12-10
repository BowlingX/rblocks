import { graphql } from '#gql'

export const OrphanedDocumentRowFragment = graphql(`
  fragment OrphanedDocumentRow on OrphanedDocument {
    documentId
    nodeId
    parentNodeId
    baselineVariantId
    deletedAt
    lastKnownName
    lastKnownSlugPath
    tree
    wasPublished
    sourceKind
    sourceOpId
    nodeType
    isLive
    deletedByUser {
      name
      image
      kind
    }
  }
`)

export const OrphanedDocumentsQuery = graphql(`
  query OrphanedDocuments($first: Int!, $after: Cursor, $trees: [TreeKind!]) {
    orphanedDocuments(first: $first, after: $after, pTrees: $trees) {
      nodes {
        ...OrphanedDocumentRow
      }
      pageInfo {
        hasNextPage
        endCursor
      }
      totalCount
    }
  }
`)

export const DocumentPublishHistoryRowFragment = graphql(`
  fragment DocumentPublishHistoryRow on DocumentPublishHistory {
    rowId
    variantId
    publishId
    action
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
    createdAt
  }
`)

export const DocumentPublishHistoryQuery = graphql(`
  query DocumentPublishHistory(
    $documentId: UUID!
    $first: Int!
    $after: Cursor
    $condition: DocumentPublishHistoryCondition = {}
  ) {
    document(rowId: $documentId) {
      rowId
      documentPublishHistories(
        first: $first
        after: $after
        condition: $condition
        orderBy: [CREATED_AT_DESC]
      ) {
        nodes {
          ...DocumentPublishHistoryRow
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

export const DocumentPublishHistoryDiffQuery = graphql(`
  query DocumentPublishHistoryDiff($historyId: UUID!) {
    documentPublishHistory(rowId: $historyId) {
      rowId
      createdAt
      content
      metadata
      previous {
        rowId
        createdAt
        content
        metadata
      }
    }
  }
`)

export const RestoreDeletedTreeNodeMutation = graphql(`
  mutation RestoreDeletedTreeNode(
    $nodeId: UUID!
    $targetParentId: UUID
    $newSlug: String
    $restoreToRoot: Boolean
    $newName: String
  ) {
    restoreDeletedTreeNode(
      input: {
        pNodeId: $nodeId
        pTargetParentId: $targetParentId
        pNewSlug: $newSlug
        pRestoreToRoot: $restoreToRoot
        pNewName: $newName
      }
    ) {
      result {
        ...DocumentTreeRow
      }
    }
  }
`)

export const RestoreDeletedSymbolNodeMutation = graphql(`
  mutation RestoreDeletedSymbolNode(
    $nodeId: UUID!
    $targetParentId: UUID
    $newSlug: String
    $restoreToRoot: Boolean
    $newName: String
  ) {
    restoreDeletedSymbolNode(
      input: {
        pNodeId: $nodeId
        pTargetParentId: $targetParentId
        pNewSlug: $newSlug
        pRestoreToRoot: $restoreToRoot
        pNewName: $newName
      }
    ) {
      result {
        rowId
        parentId
        slug
        slugPath
        name
        nodeType
      }
    }
  }
`)

export const RestoreDeletedTemplateNodeMutation = graphql(`
  mutation RestoreDeletedTemplateNode(
    $nodeId: UUID!
    $targetParentId: UUID
    $newSlug: String
    $restoreToRoot: Boolean
    $newName: String
  ) {
    restoreDeletedTemplateNode(
      input: {
        pNodeId: $nodeId
        pTargetParentId: $targetParentId
        pNewSlug: $newSlug
        pRestoreToRoot: $restoreToRoot
        pNewName: $newName
      }
    ) {
      result {
        rowId
        parentId
        slug
        slugPath
        name
        nodeType
      }
    }
  }
`)

export const RestoreDeletedAssetNodeMutation = graphql(`
  mutation RestoreDeletedAssetNode(
    $nodeId: UUID!
    $targetParentId: UUID
    $newSlug: String
    $restoreToRoot: Boolean
    $newName: String
  ) {
    restoreDeletedAssetNode(
      input: {
        pNodeId: $nodeId
        pTargetParentId: $targetParentId
        pNewSlug: $newSlug
        pRestoreToRoot: $restoreToRoot
        pNewName: $newName
      }
    ) {
      result {
        rowId
        parentId
        slug
        slugPath
        name
        nodeType
      }
    }
  }
`)

export const PurgeDeletedTreeNodeMutation = graphql(`
  mutation PurgeDeletedTreeNode($nodeId: UUID!) {
    purgeDeletedTreeNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

export const EmptyDocumentTrashMutation = graphql(`
  mutation EmptyDocumentTrash {
    emptyDocumentTrash(input: {}) {
      result
    }
  }
`)

export const PurgeDeletedSymbolNodeMutation = graphql(`
  mutation PurgeDeletedSymbolNode($nodeId: UUID!) {
    purgeDeletedSymbolNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

export const EmptySymbolTrashMutation = graphql(`
  mutation EmptySymbolTrash {
    emptySymbolTrash(input: {}) {
      result
    }
  }
`)

export const PurgeDeletedTemplateNodeMutation = graphql(`
  mutation PurgeDeletedTemplateNode($nodeId: UUID!) {
    purgeDeletedTemplateNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

export const EmptyTemplateTrashMutation = graphql(`
  mutation EmptyTemplateTrash {
    emptyTemplateTrash(input: {}) {
      result
    }
  }
`)

export const PurgeDeletedAssetNodeMutation = graphql(`
  mutation PurgeDeletedAssetNode($nodeId: UUID!) {
    purgeDeletedAssetNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

export const EmptyAssetTrashMutation = graphql(`
  mutation EmptyAssetTrash {
    emptyAssetTrash(input: {}) {
      result
    }
  }
`)

export const RestoreDocumentContentMutation = graphql(`
  mutation RestoreDocumentContent($historyId: UUID!, $variantId: UUID) {
    restoreDocumentContent(
      input: { pHistoryId: $historyId, pVariantId: $variantId }
    ) {
      result {
        rowId
        documentId
      }
    }
  }
`)

export const DocumentContentRestoredSubscription = graphql(`
  subscription DocumentContentRestored($documentId: UUID!) {
    documentContentRestored(documentId: $documentId) {
      event
      id
    }
  }
`)
