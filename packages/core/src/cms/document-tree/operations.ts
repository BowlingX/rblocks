import { graphql } from '../../gql/gql.js'

export const FetchSubtreeQuery = graphql(`
  query FetchSubtree($rootId: UUID) {
    fetchSubtree(pRootId: $rootId) {
      nodes {
        rowId
        parentId
        slug
        slugPath
        orderIndex
        sortPath
        metadata
        documentId
      }
    }
  }
`)

export const AddTreeNodeMutation = graphql(`
  mutation AddTreeNode(
    $parentId: UUID
    $slug: String!
    $orderIndex: String
    $metadata: JSON
    $documentId: UUID
  ) {
    addTreeNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pOrderIndex: $orderIndex
        pMetadata: $metadata
        pDocumentId: $documentId
      }
    ) {
      result {
        rowId
        parentId
        slug
        slugPath
        orderIndex
        sortPath
        metadata
        documentId
      }
    }
  }
`)

export const MoveTreeNodeMutation = graphql(`
  mutation MoveTreeNode(
    $nodeId: UUID!
    $newParentId: UUID
    $newOrderIndex: String
  ) {
    moveTreeNode(
      input: {
        pNodeId: $nodeId
        pNewParentId: $newParentId
        pNewOrderIndex: $newOrderIndex
      }
    ) {
      result {
        rowId
        parentId
        slug
        slugPath
        orderIndex
        sortPath
        metadata
        documentId
      }
    }
  }
`)

export const ReorderTreeNodeMutation = graphql(`
  mutation ReorderTreeNode($nodeId: UUID!, $newOrderIndex: String!) {
    reorderTreeNode(
      input: { pNodeId: $nodeId, pNewOrderIndex: $newOrderIndex }
    ) {
      result {
        rowId
        orderIndex
        sortPath
      }
    }
  }
`)

export const DeleteTreeNodeMutation = graphql(`
  mutation DeleteTreeNode($nodeId: UUID!) {
    deleteTreeNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)
