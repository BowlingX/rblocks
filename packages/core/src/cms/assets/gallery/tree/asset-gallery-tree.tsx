'use client'

import { useCallback, useEffect, useState } from 'react'

import { cx } from 'cva'
import { Folder, Images } from 'lucide-react'
import { useIntl } from 'react-intl'

import { UsageConfirm } from '#cms/references'
import { useTreeNodeLabel } from '#editor/sidebar/tree-browser/use-tree-node-label.js'
import { type ConfirmCopy, useConfirmAction } from '#ui/dialog'
import { acceptAssetMoveDrag, DRAG_TYPE_ASSET_MOVE } from '#ui/dnd-constants'
import { flushDivider } from '#ui/shared/flush-divider.js'
import { Text } from '#ui/text'
import { Tree } from '#ui/tree'

import type { CreateAssetFolderResult } from './create-asset-folder-form.js'

import { GALLERY_ROOT_ID } from '../gallery-state.js'
import { AssetFolderActions } from './asset-folder-actions.js'
import { AssetGalleryTreeHeader } from './asset-gallery-tree-header.js'
import { messages } from './asset-gallery-tree.lang.js'
import styles from './asset-gallery-tree.module.css'
import {
  type GalleryTreeNode,
  useAssetGalleryTree,
} from './use-asset-gallery-tree.js'

export interface AssetGalleryTreeProps {
  /** Selected folder row ID; `null` selects the synthetic "Uncategorized" root. */
  selectedFolderId: string | null
  /** Called with the folder row ID, or `null` when "Uncategorized" is chosen. */
  onSelectFolder: (id: string | null) => void
  /** Called when an asset row from the grid is dropped onto a folder (`null` = root level; `parentName` = target folder name). */
  onDropAsset: (
    nodeRowId: string,
    parentId: string | null,
    parentName: string | null,
  ) => void
  /** Called after a folder and the assets below it moved to the trash. */
  onFolderDeleted?: () => void
  /** Hides folder management (trash, create, rename, delete, drag & drop). */
  readOnly?: boolean
  /** Dims and disables the panel, e.g. while files are uploading so queued files keep their target folder. */
  dimmed?: boolean
}

const canRenameFolder = (node: GalleryTreeNode) => node.nodeType === 'folder'

const getNodeIcon = (node: GalleryTreeNode) =>
  node.nodeType === 'root' ? <Images /> : <Folder />

const DELETE_COPY: ConfirmCopy = {
  title: messages.confirmDeleteTitle,
  description: messages.confirmDeleteDescription,
  action: messages.deleteFolder,
  destructive: true,
}

type GalleryTree = ReturnType<typeof useAssetGalleryTree>

function useFolderLabel() {
  const intl = useIntl()
  const nodeLabel = useTreeNodeLabel()
  return useCallback(
    (node: GalleryTreeNode) =>
      node.nodeType === 'root'
        ? intl.formatMessage(messages.uncategorized)
        : nodeLabel(node),
    [intl, nodeLabel],
  )
}

function useDeleteFolderConfirm(
  { dataSource, deleteNode }: GalleryTree,
  onDeleted: (() => void) | undefined,
) {
  const label = useFolderLabel()
  const deleteConfirmed = useCallback(
    async (nodeId: string) => {
      await deleteNode(nodeId)
      onDeleted?.()
    },
    [deleteNode, onDeleted],
  )
  return useConfirmAction(DELETE_COPY, deleteConfirmed, (nodeId) => {
    const node = dataSource?.getNode(nodeId)
    return { name: node ? label(node) : undefined }
  })
}

function useFolderSelection(
  dataSource: GalleryTree['dataSource'],
  selectedFolderId: string | null,
  onSelectFolder: (id: string | null) => void,
) {
  useEffect(() => {
    if (!dataSource || !selectedFolderId) return
    if (!dataSource.getNode(selectedFolderId)) {
      onSelectFolder(null)
    }
  }, [dataSource, selectedFolderId, onSelectFolder])

  const onSelectChange = useCallback(
    (nodeId: string | null) => {
      onSelectFolder(
        nodeId === null || nodeId === GALLERY_ROOT_ID ? null : nodeId,
      )
    },
    [onSelectFolder],
  )
  return { selectedId: selectedFolderId ?? GALLERY_ROOT_ID, onSelectChange }
}

interface FolderTreeProps {
  tree: GalleryTree
  getNodeLabel: (node: GalleryTreeNode) => string
  selectedFolderId: string | null
  onSelectFolder: (id: string | null) => void
  readOnly: boolean
  interactive: boolean
  onDeleteFolder: (nodeId: string) => void
}

function FolderTree({
  tree,
  getNodeLabel,
  selectedFolderId,
  onSelectFolder,
  readOnly,
  interactive,
  onDeleteFolder,
}: FolderTreeProps) {
  const intl = useIntl()
  const [editingId, setEditingId] = useState<string | null>(null)
  const selectionProps = useFolderSelection(
    tree.dataSource,
    selectedFolderId,
    onSelectFolder,
  )

  const renderNodeActions = useCallback(
    (nodeId: string) =>
      nodeId === GALLERY_ROOT_ID ? null : (
        <AssetFolderActions
          nodeId={nodeId}
          onRename={setEditingId}
          onDelete={onDeleteFolder}
        />
      ),
    [onDeleteFolder],
  )

  if (!tree.dataSource) {
    return tree.loading ? null : (
      <Text variant="secondary" size="sm">
        {intl.formatMessage(messages.emptyFolders)}
      </Text>
    )
  }
  return (
    <Tree
      dataSource={tree.dataSource}
      getNodeLabel={getNodeLabel}
      getNodeIcon={getNodeIcon}
      {...selectionProps}
      expandedIds={tree.expandedIds}
      onExpandedChange={tree.onExpandedChange}
      showSearch
      enableDragDrop={!readOnly}
      onDrop={tree.handleDrop}
      canDrag={tree.canDrag}
      canDrop={tree.canDrop}
      dragMoveType={DRAG_TYPE_ASSET_MOVE}
      acceptDrag={acceptAssetMoveDrag}
      readOnly={!interactive}
      editingId={editingId}
      onEditingIdChange={setEditingId}
      onRename={tree.renameNode}
      canRename={canRenameFolder}
      renderNodeActions={interactive ? renderNodeActions : undefined}
    />
  )
}

export function AssetGalleryTree({
  selectedFolderId,
  onSelectFolder,
  onDropAsset,
  onFolderDeleted,
  readOnly = false,
  dimmed = false,
}: AssetGalleryTreeProps) {
  const intl = useIntl()
  const tree = useAssetGalleryTree({ onDropAsset })
  const deleteConfirm = useDeleteFolderConfirm(tree, onFolderDeleted)
  const getNodeLabel = useFolderLabel()

  const { expandNode } = tree
  const handleFolderCreated = useCallback(
    (result: CreateAssetFolderResult) => {
      if (result.parentId) expandNode(result.parentId)
    },
    [expandNode],
  )

  return (
    <section
      aria-label={intl.formatMessage(messages.folders)}
      inert={dimmed || undefined}
      className={cx(
        styles['treePanel'],
        flushDivider(),
        dimmed && styles['treePanelDimmed'],
      )}
    >
      <AssetGalleryTreeHeader
        dataSource={tree.dataSource}
        getNodeLabel={getNodeLabel}
        selectedFolderId={selectedFolderId}
        onFolderCreated={handleFolderCreated}
        readOnly={readOnly}
      />
      <FolderTree
        tree={tree}
        getNodeLabel={getNodeLabel}
        selectedFolderId={selectedFolderId}
        onSelectFolder={onSelectFolder}
        readOnly={readOnly}
        interactive={!readOnly && !dimmed}
        onDeleteFolder={deleteConfirm.request}
      />
      <UsageConfirm
        {...deleteConfirm.dialog}
        nodeId={deleteConfirm.subject}
        impact="asset"
      />
    </section>
  )
}
