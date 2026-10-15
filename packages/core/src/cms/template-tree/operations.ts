import { graphql } from '#gql'

export const TemplateTreeRowFragment = graphql(`
  fragment TemplateTreeRow on TemplateTree {
    rowId
    parentId
    slug
    slugPath
    orderIndex
    sortPath
    name
    nodeType
    icon
    ... on Template {
      documentId
    }
  }
`)

export const FetchTemplateTreeNodeQuery = graphql(`
  query FetchTemplateTreeNode($rowId: UUID!) {
    templateTrees(condition: { rowId: $rowId }, first: 1) {
      nodes {
        ...TemplateTreeRow
      }
    }
  }
`)

export const FetchTemplateSubtreeQuery = graphql(`
  query FetchTemplateSubtree($rootId: UUID) {
    subtree: fetchTemplateSubtree(pRootId: $rootId) {
      nodes {
        ...TemplateTreeRow
      }
    }
  }
`)

export const AddTemplateNodeMutation = graphql(`
  mutation AddTemplateNode(
    $parentId: UUID
    $slug: String
    $orderIndex: String
    $name: String
    $documentId: UUID
    $nodeType: TemplateTreeNodeType
  ) {
    created: addTemplateNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pOrderIndex: $orderIndex
        pName: $name
        pDocumentId: $documentId
        pNodeType: $nodeType
      }
    ) {
      result {
        ...TemplateTreeRow
      }
    }
  }
`)

export const AddTemplateFolderMutation = graphql(`
  mutation AddTemplateFolder(
    $parentId: UUID
    $name: String
    $orderIndex: String
  ) {
    created: addTemplateNode(
      input: {
        pParentId: $parentId
        pName: $name
        pNodeType: folder
        pOrderIndex: $orderIndex
      }
    ) {
      result {
        rowId
        ...TemplateTreeRow
      }
    }
  }
`)

export const MoveTemplateNodeMutation = graphql(`
  mutation MoveTemplateNode(
    $nodeId: UUID
    $newParentId: UUID
    $newOrderIndex: String
  ) {
    moveTemplateNode(
      input: {
        pNodeId: $nodeId
        pNewParentId: $newParentId
        pNewOrderIndex: $newOrderIndex
      }
    ) {
      result {
        ...TemplateTreeRow
      }
    }
  }
`)

export const ReorderTemplateNodeMutation = graphql(`
  mutation ReorderTemplateNode($nodeId: UUID!, $newOrderIndex: String!) {
    reorderTemplateNode(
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

export const DeleteTemplateNodeMutation = graphql(`
  mutation DeleteTemplateNode($nodeId: UUID!) {
    deleteTemplateNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

export const RenameTemplateNodeMutation = graphql(`
  mutation RenameTemplateNode($rowId: UUID!, $name: String!) {
    renameTemplateNodeName(input: { pNodeId: $rowId, pNewName: $name }) {
      result {
        ...TemplateTreeRow
      }
    }
  }
`)

export const TemplateTreeChangedSubscription = graphql(`
  subscription TemplateTreeChanged {
    templateTreeChanged {
      event
      id
      row {
        ...TemplateTreeRow
      }
    }
  }
`)

export const CreateTemplateWithDocumentMutation = graphql(`
  mutation CreateTemplateWithDocument(
    $documentId: UUID!
    $data: Base64EncodedBinary!
    $slug: String!
    $name: String!
    $orderIndex: String!
    $parentId: UUID
  ) {
    created: createTemplateWithDocument(
      input: {
        pDocumentId: $documentId
        pData: $data
        pSlug: $slug
        pName: $name
        pOrderIndex: $orderIndex
        pParentId: $parentId
      }
    ) {
      result {
        ...TemplateTreeRow
      }
    }
  }
`)

export const UpdateTemplateNodeMutation = graphql(`
  mutation UpdateTemplateNode(
    $rowId: UUID!
    $name: String!
    $slug: String
    $icon: String
  ) {
    updateTemplateNode(
      input: { pNodeId: $rowId, pName: $name, pSlug: $slug, pIcon: $icon }
    ) {
      result {
        ...TemplateTreeRow
      }
    }
  }
`)

export const DuplicateTemplateNodeMutation = graphql(`
  mutation DuplicateTemplateNode($rowId: UUID!, $orderIndex: String!) {
    duplicateTemplateNode(
      input: { pNodeId: $rowId, pOrderIndex: $orderIndex }
    ) {
      result {
        ...TemplateTreeRow
      }
    }
  }
`)
