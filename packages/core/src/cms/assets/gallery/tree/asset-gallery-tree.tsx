'use client'

import { useCallback, useEffect, useState } from 'react'

import { cx } from 'cva'
import { Folder, Images } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { ConfirmCopy } from '#ui/dialog'

import { UsageConfirm, useUsageConfirm } from '#cms/references'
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
  /** Hides folder management (create, rename, delete, drag & drop). */
  readOnly?: boolean
  /** Dims and disables the panel, e.g. while files are uploading so queued files keep their target folder. */
  dimmed?: boolean
}

const canRenameFolder = (node: GalleryTreeNode) => node.nodeType === 'folder'
const identity = (nodeId: string) => nodeId

const DELETE_COPY: ConfirmCopy = {
  title: messages.confirmDeleteTitle,
  description: messages.confirmDeleteDescription,
  action: messages.deleteFolder,
  destructive: true,
}

export function AssetGalleryTree({
  selectedFolderId,
  onSelectFolder,
  onDropAsset,
  readOnly = false,
  dimmed = false,
}: AssetGalleryTreeProps) {
  const intl = useIntl()
  const tree = useAssetGalleryTree({ onDropAsset })
  const [editingId, setEditingId] = useState<string | null>(null)
  const interactive = !readOnly && !dimmed

  const handleSelectChange = useCallback(
    (nodeId: string | null) => {
      onSelectFolder(
        nodeId === null || nodeId === GALLERY_ROOT_ID ? null : nodeId,
      )
    },
    [onSelectFolder],
  )

  const { dataSource } = tree
  useEffect(() => {
    if (!dataSource || !selectedFolderId) return
    if (!dataSource.getNode(selectedFolderId)) {
      onSelectFolder(null)
    }
  }, [dataSource, selectedFolderId, onSelectFolder])

  const getNodeLabel = useCallback(
    (node: GalleryTreeNode) =>
      node.nodeType === 'root'
        ? intl.formatMessage(messages.uncategorized)
        : node.name,
    [intl],
  )

  const getNodeIcon = useCallback(
    (node: GalleryTreeNode) =>
      node.nodeType === 'root' ? <Images /> : <Folder />,
    [],
  )

  const startRename = useCallback((nodeId: string) => setEditingId(nodeId), [])

  const { deleteNode } = tree
  const deleteConfirmed = useCallback(
    async (nodeId: string) => {
      await deleteNode(nodeId)
    },
    [deleteNode],
  )
  const deleteConfirm = useUsageConfirm(
    DELETE_COPY,
    deleteConfirmed,
    (nodeId) => ({ name: dataSource?.getNode(nodeId)?.name }),
    { nodeIdOf: identity, impact: 'asset' },
  )

  const renderNodeActions = useCallback(
    (nodeId: string) => {
      if (nodeId === GALLERY_ROOT_ID) return null
      return (
        <AssetFolderActions
          nodeId={nodeId}
          onRename={startRename}
          onDelete={deleteConfirm.request}
        />
      )
    },
    [startRename, deleteConfirm.request],
  )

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
      {tree.dataSource ? (
        <Tree
          dataSource={tree.dataSource}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          selectedId={selectedFolderId ?? GALLERY_ROOT_ID}
          onSelectChange={handleSelectChange}
          expandedIds={tree.expandedIds}
          onExpandedChange={tree.onExpandedChange}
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
      ) : (
        !tree.loading && (
          <Text variant="secondary" size="sm">
            {intl.formatMessage(messages.emptyFolders)}
          </Text>
        )
      )}
      <UsageConfirm {...deleteConfirm.dialog} />
    </section>
  )
}
