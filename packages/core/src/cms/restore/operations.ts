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
    deletedByUser {
      name
      image
    }
  }
`)

export const OrphanedDocumentsQuery = graphql(`
  query OrphanedDocuments($first: Int!, $after: Cursor) {
    orphanedDocuments(first: $first, after: $after) {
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
    publishedBy
    publishedByUser {
      name
      image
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

export const RestoreDeletedTreeNodeMutation = graphql(`
  mutation RestoreDeletedTreeNode(
    $nodeId: UUID!
    $targetParentId: UUID
    $newSlug: String
    $restoreToRoot: Boolean
  ) {
    restoreDeletedTreeNode(
      input: {
        pNodeId: $nodeId
        pTargetParentId: $targetParentId
        pNewSlug: $newSlug
        pRestoreToRoot: $restoreToRoot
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
  ) {
    restoreDeletedSymbolNode(
      input: {
        pNodeId: $nodeId
        pTargetParentId: $targetParentId
        pNewSlug: $newSlug
        pRestoreToRoot: $restoreToRoot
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
  ) {
    restoreDeletedTemplateNode(
      input: {
        pNodeId: $nodeId
        pTargetParentId: $targetParentId
        pNewSlug: $newSlug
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
