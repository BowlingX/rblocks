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
    fetchTemplateSubtree(pRootId: $rootId) {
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
    addTemplateNode(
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
    $slug: String
    $name: String
    $orderIndex: String
  ) {
    addTemplateNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pName: $name
        pNodeType: folder
        pOrderIndex: $orderIndex
      }
    ) {
      result {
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

export const CreateTemplateDocumentMutation = graphql(`
  mutation CreateTemplateDocument($rowId: UUID!, $data: Base64EncodedBinary!) {
    createDocumentWithContent(input: { pRowId: $rowId, pData: $data }) {
      result {
        documentId
      }
    }
  }
`)
