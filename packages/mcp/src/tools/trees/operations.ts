import { graphql } from '#gql/gql.js'

/** Same columns under four type names, spelled out per tree, projected as one shape. */
export const DocumentSubtreeQuery = graphql(`
  query McpDocumentSubtree($rootId: UUID, $after: Cursor) {
    subtree: fetchSubtree(pRootId: $rootId, first: 1000, after: $after) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        __typename
        rowId
        name
        slug
        slugPath
        parentId
        orderIndex
        icon
        createdAt
        updatedAt
        createdBy
        updatedBy
      }
    }
  }
`)

export const SymbolSubtreeQuery = graphql(`
  query McpSymbolSubtree($rootId: UUID, $after: Cursor) {
    subtree: fetchSymbolSubtree(pRootId: $rootId, first: 1000, after: $after) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        __typename
        rowId
        name
        slug
        slugPath
        parentId
        orderIndex
        icon
        createdAt
        updatedAt
        createdBy
        updatedBy
      }
    }
  }
`)

export const TemplateSubtreeQuery = graphql(`
  query McpTemplateSubtree($rootId: UUID, $after: Cursor) {
    subtree: fetchTemplateSubtree(
      pRootId: $rootId
      first: 1000
      after: $after
    ) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        __typename
        rowId
        name
        slug
        slugPath
        parentId
        orderIndex
        icon
        createdAt
        updatedAt
        createdBy
        updatedBy
      }
    }
  }
`)

export const AssetSubtreeQuery = graphql(`
  query McpAssetSubtree($rootId: UUID, $after: Cursor) {
    subtree: fetchAssetSubtree(pRootId: $rootId, first: 1000, after: $after) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        __typename
        rowId
        name
        slug
        slugPath
        parentId
        orderIndex
        createdAt
        updatedAt
        createdBy
        updatedBy
      }
    }
  }
`)

export const MoveDocumentNodeMutation = graphql(`
  mutation McpMoveDocumentNodeRelative(
    $nodeId: UUID!
    $targetId: UUID
    $position: TreePosition!
  ) {
    moveTreeNodeRelative(
      input: { pNodeId: $nodeId, pTargetId: $targetId, pPosition: $position }
    ) {
      result {
        rowId
        parentId
        slugPath
      }
    }
  }
`)

export const MoveSymbolNodeMutation = graphql(`
  mutation McpMoveSymbolNodeRelative(
    $nodeId: UUID!
    $targetId: UUID
    $position: TreePosition!
  ) {
    moveSymbolNodeRelative(
      input: { pNodeId: $nodeId, pTargetId: $targetId, pPosition: $position }
    ) {
      result {
        rowId
        parentId
        slugPath
      }
    }
  }
`)

export const MoveTemplateNodeMutation = graphql(`
  mutation McpMoveTemplateNodeRelative(
    $nodeId: UUID!
    $targetId: UUID
    $position: TreePosition!
  ) {
    moveTemplateNodeRelative(
      input: { pNodeId: $nodeId, pTargetId: $targetId, pPosition: $position }
    ) {
      result {
        rowId
        parentId
        slugPath
      }
    }
  }
`)

export const MoveAssetNodeMutation = graphql(`
  mutation McpMoveAssetNodeRelative(
    $nodeId: UUID!
    $targetId: UUID
    $position: TreePosition!
  ) {
    moveAssetNodeRelative(
      input: { pNodeId: $nodeId, pTargetId: $targetId, pPosition: $position }
    ) {
      result {
        rowId
        parentId
        slugPath
      }
    }
  }
`)

export const RenameDocumentNodeMutation = graphql(`
  mutation McpRenameDocumentNode($nodeId: UUID!, $name: String!) {
    renamed: renameTreeNodeName(input: { pNodeId: $nodeId, pNewName: $name }) {
      result {
        rowId
        name
      }
    }
  }
`)

export const RenameSymbolNodeMutation = graphql(`
  mutation McpRenameSymbolNode($nodeId: UUID!, $name: String!) {
    renamed: renameSymbolNodeName(
      input: { pNodeId: $nodeId, pNewName: $name }
    ) {
      result {
        rowId
        name
      }
    }
  }
`)

export const RenameTemplateNodeMutation = graphql(`
  mutation McpRenameTemplateNode($nodeId: UUID!, $name: String!) {
    renamed: renameTemplateNodeName(
      input: { pNodeId: $nodeId, pNewName: $name }
    ) {
      result {
        rowId
        name
      }
    }
  }
`)

export const RenameAssetNodeMutation = graphql(`
  mutation McpRenameAssetNode($nodeId: UUID!, $name: String!) {
    renamed: renameAssetNodeName(input: { pNodeId: $nodeId, pNewName: $name }) {
      result {
        rowId
        name
      }
    }
  }
`)

export const ReslugDocumentNodeMutation = graphql(`
  mutation McpReslugDocumentNode($nodeId: UUID!, $slug: String!) {
    renameTreeNodeSlug(input: { pNodeId: $nodeId, pNewSlug: $slug }) {
      result {
        rowId
        slug
        slugPath
      }
    }
  }
`)

export const ReslugSymbolNodeMutation = graphql(`
  mutation McpReslugSymbolNode($nodeId: UUID!, $slug: String!) {
    renameSymbolNodeSlug(input: { pNodeId: $nodeId, pNewSlug: $slug }) {
      result {
        rowId
        slug
        slugPath
      }
    }
  }
`)

export const ReslugTemplateNodeMutation = graphql(`
  mutation McpReslugTemplateNode($nodeId: UUID!, $slug: String!) {
    renameTemplateNodeSlug(input: { pNodeId: $nodeId, pNewSlug: $slug }) {
      result {
        rowId
        slug
        slugPath
      }
    }
  }
`)

export const ReslugAssetNodeMutation = graphql(`
  mutation McpReslugAssetNode($nodeId: UUID!, $slug: String!) {
    renameAssetNodeSlug(input: { pNodeId: $nodeId, pNewSlug: $slug }) {
      result {
        rowId
        slug
        slugPath
      }
    }
  }
`)

export const DeleteDocumentNodeMutation = graphql(`
  mutation McpDeleteDocumentNode($nodeId: UUID!) {
    deleteTreeNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

export const DeleteSymbolNodeMutation = graphql(`
  mutation McpDeleteSymbolNode($nodeId: UUID!) {
    deleteSymbolNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

export const DeleteTemplateNodeMutation = graphql(`
  mutation McpDeleteTemplateNode($nodeId: UUID!) {
    deleteTemplateNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

export const DeleteAssetNodeMutation = graphql(`
  mutation McpDeleteAssetNode($nodeId: UUID!) {
    deleteAssetNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

/** A page-tree folder is URL-transparent, so its slug must be null. */
export const AddDocumentFolderMutation = graphql(`
  mutation McpAddDocumentFolder(
    $parentId: UUID
    $slug: String
    $name: String!
  ) {
    created: addTreeNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pName: $name
        pNodeType: folder
      }
    ) {
      result {
        rowId
        name
        slug
      }
    }
  }
`)

export const AddSymbolFolderMutation = graphql(`
  mutation McpAddSymbolFolder($parentId: UUID, $slug: String, $name: String!) {
    created: addSymbolNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pName: $name
        pNodeType: folder
      }
    ) {
      result {
        rowId
        name
        slug
      }
    }
  }
`)

export const AddTemplateFolderMutation = graphql(`
  mutation McpAddTemplateFolder(
    $parentId: UUID
    $slug: String
    $name: String!
  ) {
    created: addTemplateNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pName: $name
        pNodeType: folder
      }
    ) {
      result {
        rowId
        name
        slug
      }
    }
  }
`)

export const AddAssetFolderMutation = graphql(`
  mutation McpAddAssetFolder($parentId: UUID, $slug: String, $name: String!) {
    created: addAssetNode(
      input: {
        pParentId: $parentId
        pSlug: $slug
        pName: $name
        pNodeType: folder
      }
    ) {
      result {
        rowId
        name
        slug
      }
    }
  }
`)

export const UpdateDocumentNodeMutation = graphql(`
  mutation McpUpdateDocumentNode($nodeId: UUID!, $name: String, $icon: String) {
    updateTreeNode(input: { pNodeId: $nodeId, pName: $name, pIcon: $icon }) {
      result {
        rowId
        icon
      }
    }
  }
`)

export const DuplicateDocumentNodeMutation = graphql(`
  mutation McpDuplicateDocumentNode($nodeId: UUID!, $orderIndex: String!) {
    duplicated: duplicateTreeNode(
      input: { pNodeId: $nodeId, pOrderIndex: $orderIndex }
    ) {
      result {
        rowId
        slug
        slugPath
      }
    }
  }
`)

export const UpdateSymbolNodeMutation = graphql(`
  mutation McpUpdateSymbolNode($nodeId: UUID!, $name: String, $icon: String) {
    updateSymbolNode(input: { pNodeId: $nodeId, pName: $name, pIcon: $icon }) {
      result {
        rowId
        icon
      }
    }
  }
`)

export const DuplicateSymbolNodeMutation = graphql(`
  mutation McpDuplicateSymbolNode($nodeId: UUID!, $orderIndex: String!) {
    duplicated: duplicateSymbolNode(
      input: { pNodeId: $nodeId, pOrderIndex: $orderIndex }
    ) {
      result {
        rowId
        slug
        slugPath
      }
    }
  }
`)

export const UpdateTemplateNodeMutation = graphql(`
  mutation McpUpdateTemplateNode($nodeId: UUID!, $name: String, $icon: String) {
    updateTemplateNode(
      input: { pNodeId: $nodeId, pName: $name, pIcon: $icon }
    ) {
      result {
        rowId
        icon
      }
    }
  }
`)

export const DuplicateTemplateNodeMutation = graphql(`
  mutation McpDuplicateTemplateNode($nodeId: UUID!, $orderIndex: String!) {
    duplicated: duplicateTemplateNode(
      input: { pNodeId: $nodeId, pOrderIndex: $orderIndex }
    ) {
      result {
        rowId
        slug
        slugPath
      }
    }
  }
`)

export const TreeTrashQuery = graphql(`
  query McpTreeTrash($trees: [TreeKind!], $after: Cursor) {
    trash: orphanedDocuments(pTrees: $trees, first: 1000, after: $after) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        nodeId
        parentNodeId
        lastKnownName
        lastKnownSlugPath
        nodeType
        isLive
        deletedAt
        deletedBy
      }
    }
  }
`)

export const PurgeDeletedDocumentNodeMutation = graphql(`
  mutation McpPurgeDeletedDocumentNode($nodeId: UUID!) {
    purged: purgeDeletedTreeNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

export const EmptyDocumentTrashMutation = graphql(`
  mutation McpEmptyDocumentTrash {
    purged: emptyDocumentTrash(input: {}) {
      result
    }
  }
`)

export const PurgeDeletedSymbolNodeMutation = graphql(`
  mutation McpPurgeDeletedSymbolNode($nodeId: UUID!) {
    purged: purgeDeletedSymbolNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

export const EmptySymbolTrashMutation = graphql(`
  mutation McpEmptySymbolTrash {
    purged: emptySymbolTrash(input: {}) {
      result
    }
  }
`)

export const PurgeDeletedTemplateNodeMutation = graphql(`
  mutation McpPurgeDeletedTemplateNode($nodeId: UUID!) {
    purged: purgeDeletedTemplateNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

export const EmptyTemplateTrashMutation = graphql(`
  mutation McpEmptyTemplateTrash {
    purged: emptyTemplateTrash(input: {}) {
      result
    }
  }
`)

export const PurgeDeletedAssetNodeMutation = graphql(`
  mutation McpPurgeDeletedAssetNode($nodeId: UUID!) {
    purged: purgeDeletedAssetNode(input: { pNodeId: $nodeId }) {
      result
    }
  }
`)

export const EmptyAssetTrashMutation = graphql(`
  mutation McpEmptyAssetTrash {
    purged: emptyAssetTrash(input: {}) {
      result
    }
  }
`)
