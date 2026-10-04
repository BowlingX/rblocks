import { graphql } from '#gql'

export const SymbolTreeRowFragment = graphql(`
  fragment SymbolTreeRow on SymbolTree {
    rowId
    parentId
    slug
    slugPath
    orderIndex
    sortPath
    name
    nodeType
    icon
    ... on Symbol {
      documentId
    }
  }
`)

export const FetchSymbolTreeNodeQuery = graphql(`
  query FetchSymbolTreeNode($rowId: UUID!) {
    symbolTrees(condition: { rowId: $rowId }, first: 1) {
      nodes {
        ...SymbolTreeRow
        ... on Symbol {
          defaultVariant {
            rowId
          }
        }
      }
    }
  }
`)

export const FetchSymbolSubtreeQuery = graphql(`
  query FetchSymbolSubtree($rootId: UUID) {
    subtree: fetchSymbolSubtree(pRootId: $rootId) {
      nodes {
        ...SymbolTreeRow
      }
    }
  }
`)

export const AddSymbolNodeMutation = graphql(`
  mutation AddSymbolNode(
    $parentId: UUID
    $slug: String
    $orderIndex: String
    $name: String
    $documentId: UUID
    $nodeType: SymbolTreeNodeType
  ) {
    created: addSymbolNode(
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
        ...SymbolTreeRow
      }
    }
  }
`)

export const AddSymbolFolderMutation = graphql(`
  mutation AddSymbolFolder(
    $parentId: UUID
    $name: String
    $orderIndex: String
  ) {
    created: addSymbolNode(
      input: {
        pParentId: $parentId
        pName: $name
        pNodeType: folder
        pOrderIndex: $orderIndex
      }
    ) {
      result {
        rowId
        ...SymbolTreeRow
      }
    }
  }
`)

export const MoveSymbolNodeMutation = graphql(`
  mutation MoveSymbolNode(
    $nodeId: UUID
    $newParentId: UUID
    $newOrderIndex: String
  ) {
    moveSymbolNode(
      input: {
        pNodeId: $nodeId
        pNewParentId: $newParentId
        pNewOrderIndex: $newOrderIndex
      }
    ) {
      result {
        ...SymbolTreeRow
      }
    }
  }
`)

export const ReorderSymbolNodeMutation = graphql(`
  mutation ReorderSymbolNode($nodeId: UUID!, $newOrderIndex: String!) {
    reorderSymbolNode(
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

export const DeleteSymbolNodeMutation = graphql(`
  mutation DeleteSymbolNode($nodeId: UUID!) {
    deleteSymbolNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

export const RenameSymbolNodeMutation = graphql(`
  mutation RenameSymbolNode($rowId: UUID!, $name: String!) {
    renameSymbolNodeName(input: { pNodeId: $rowId, pNewName: $name }) {
      result {
        ...SymbolTreeRow
      }
    }
  }
`)

export const SymbolTreeChangedSubscription = graphql(`
  subscription SymbolTreeChanged {
    symbolTreeChanged {
      event
      id
      row {
        ...SymbolTreeRow
      }
    }
  }
`)

export const CreateSymbolMutation = graphql(`
  mutation CreateSymbol(
    $symbolId: UUID!
    $data: Base64EncodedBinary!
    $name: String!
    $slug: String!
    $parentId: UUID
    $orderIndex: String!
  ) {
    createSymbolWithDocument(
      input: {
        pSymbolId: $symbolId
        pData: $data
        pName: $name
        pSlug: $slug
        pParentId: $parentId
        pOrderIndex: $orderIndex
      }
    ) {
      result {
        ...SymbolTreeRow
      }
    }
  }
`)

export const UpdateSymbolNodeMutation = graphql(`
  mutation UpdateSymbolNode(
    $rowId: UUID!
    $name: String!
    $slug: String
    $icon: String
  ) {
    updateSymbolNode(
      input: { pNodeId: $rowId, pName: $name, pSlug: $slug, pIcon: $icon }
    ) {
      result {
        ...SymbolTreeRow
      }
    }
  }
`)

export const DuplicateSymbolNodeMutation = graphql(`
  mutation DuplicateSymbolNode($rowId: UUID!, $orderIndex: String!) {
    duplicateSymbolNode(input: { pNodeId: $rowId, pOrderIndex: $orderIndex }) {
      result {
        ...SymbolTreeRow
      }
    }
  }
`)
