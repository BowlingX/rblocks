import { graphql } from '#gql'

export const DocumentTreeRowFragment = graphql(`
  fragment DocumentTreeRow on DocumentTree {
    rowId
    parentId
    slug
    orderIndex
    sortPath
    name
    nodeType
    icon
    ... on PageNode {
      slugPath
      type
      documentId
    }
  }
`)

export const WorkspaceBreadcrumbDocumentFragment = graphql(`
  fragment WorkspaceBreadcrumbDocument on DocumentTree {
    rowId
    slug
    name
    nodeType
    ... on PageNode {
      type
      documentId
    }
  }
`)

export const FetchDocumentTreeNodeQuery = graphql(`
  query FetchDocumentTreeNode($rowId: UUID!) {
    documentTrees(condition: { rowId: $rowId }, first: 1) {
      nodes {
        ...DocumentTreeRow
        ...WorkspaceBreadcrumbDocument
        ... on PageNode {
          defaultVariant {
            rowId
          }
        }
      }
    }
  }
`)

export const FetchSubtreeQuery = graphql(`
  query FetchSubtree($rootId: UUID) {
    subtree: fetchSubtree(pRootId: $rootId) {
      nodes {
        ...DocumentTreeRow
      }
    }
  }
`)

export const AddTreeNodeMutation = graphql(`
  mutation AddTreeNode(
    $parentId: UUID
    $slug: String!
    $orderIndex: String
    $name: String
    $type: String
    $documentId: UUID
    $nodeType: DocumentTreeNodeType
  ) {
    created: addTreeNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pOrderIndex: $orderIndex
        pName: $name
        pType: $type
        pDocumentId: $documentId
        pNodeType: $nodeType
      }
    ) {
      result {
        ...DocumentTreeRow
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
        ...DocumentTreeRow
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

export const CreatePageWithDocumentMutation = graphql(`
  mutation CreatePageWithDocument(
    $documentId: UUID!
    $slug: String!
    $name: String!
    $orderIndex: String!
    $parentId: UUID
    $data: Base64EncodedBinary
    $type: String
    $templateId: UUID
  ) {
    created: createPageWithDocument(
      input: {
        pDocumentId: $documentId
        pSlug: $slug
        pName: $name
        pOrderIndex: $orderIndex
        pParentId: $parentId
        pData: $data
        pType: $type
        pTemplateId: $templateId
      }
    ) {
      result {
        ...DocumentTreeRow
      }
    }
  }
`)

export const RenameTreeNodeMutation = graphql(`
  mutation RenameTreeNode($rowId: UUID!, $name: String!) {
    renameTreeNodeName(input: { pNodeId: $rowId, pNewName: $name }) {
      result {
        ...DocumentTreeRow
      }
    }
  }
`)

export const AddFolderMutation = graphql(`
  mutation AddFolder($parentId: UUID, $name: String, $orderIndex: String) {
    created: addTreeNode(
      input: {
        pParentId: $parentId
        pName: $name
        pNodeType: folder
        pOrderIndex: $orderIndex
      }
    ) {
      result {
        rowId
        ...DocumentTreeRow
      }
    }
  }
`)

export const DocumentTreeChangedSubscription = graphql(`
  subscription DocumentTreeChanged {
    documentTreeChanged {
      event
      id
      row {
        ...DocumentTreeRow
      }
    }
  }
`)

export const UpdateTreeNodeMutation = graphql(`
  mutation UpdateTreeNode(
    $rowId: UUID!
    $name: String!
    $slug: String
    $icon: String
  ) {
    updateTreeNode(
      input: { pNodeId: $rowId, pName: $name, pSlug: $slug, pIcon: $icon }
    ) {
      result {
        ...DocumentTreeRow
      }
    }
  }
`)

export const DuplicateTreeNodeMutation = graphql(`
  mutation DuplicateTreeNode($rowId: UUID!, $orderIndex: String!) {
    duplicateTreeNode(input: { pNodeId: $rowId, pOrderIndex: $orderIndex }) {
      result {
        ...DocumentTreeRow
      }
    }
  }
`)
