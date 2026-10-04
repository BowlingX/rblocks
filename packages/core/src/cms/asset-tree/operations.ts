import { graphql } from '#gql'

export const AssetTreeRowFragment = graphql(`
  fragment AssetTreeRow on AssetTree {
    rowId
    parentId
    slug
    slugPath
    orderIndex
    sortPath
    name
    nodeType
    ... on AssetNode {
      assetId
    }
  }
`)

export const FetchAssetFolderSubtreeQuery = graphql(`
  query FetchAssetFolderSubtree($rootId: UUID) {
    subtree: assetFolderSubtree(pRootId: $rootId) {
      nodes {
        ...AssetTreeRow
      }
    }
  }
`)

export const AddAssetNodeMutation = graphql(`
  mutation AddAssetNode(
    $parentId: UUID
    $slug: String
    $orderIndex: String
    $name: String
    $assetId: UUID
    $nodeType: AssetTreeNodeType
  ) {
    created: addAssetNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pOrderIndex: $orderIndex
        pName: $name
        pAssetId: $assetId
        pNodeType: $nodeType
      }
    ) {
      result {
        ...AssetTreeRow
      }
    }
  }
`)

export const AddAssetFolderMutation = graphql(`
  mutation AddAssetFolder($parentId: UUID, $name: String, $orderIndex: String) {
    created: addAssetNode(
      input: {
        pParentId: $parentId
        pName: $name
        pNodeType: folder
        pOrderIndex: $orderIndex
      }
    ) {
      result {
        rowId
        ...AssetTreeRow
      }
    }
  }
`)

export const MoveAssetNodeMutation = graphql(`
  mutation MoveAssetNode(
    $nodeId: UUID
    $newParentId: UUID
    $newOrderIndex: String
  ) {
    moveAssetNode(
      input: {
        pNodeId: $nodeId
        pNewParentId: $newParentId
        pNewOrderIndex: $newOrderIndex
      }
    ) {
      result {
        ...AssetTreeRow
      }
    }
  }
`)

export const ReorderAssetNodeMutation = graphql(`
  mutation ReorderAssetNode($nodeId: UUID!, $newOrderIndex: String!) {
    reorderAssetNode(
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

export const DeleteAssetNodeMutation = graphql(`
  mutation DeleteAssetNode($nodeId: UUID!) {
    deleteAssetNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

export const RenameAssetNodeMutation = graphql(`
  mutation RenameAssetNode($rowId: UUID!, $name: String!) {
    renameAssetNodeName(input: { pNodeId: $rowId, pNewName: $name }) {
      result {
        ...AssetTreeRow
      }
    }
  }
`)

export const AssetTreeChangedSubscription = graphql(`
  subscription AssetTreeChanged {
    assetTreeChanged {
      event
      id
      row {
        ...AssetTreeRow
      }
    }
  }
`)
