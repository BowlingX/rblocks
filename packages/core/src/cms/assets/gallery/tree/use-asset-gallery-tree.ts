'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { DropPosition, TreeDropEvent } from '#ui/tree/tree-context.jsx'
import type { TreeDataSource } from '#ui/tree/tree-data-source.js'

import { type AssetTreeNode, useAssetTree } from '#cms/asset-tree'
import { withRootOption } from '#ui/tree'

import { galleryCanDrop, resolveAssetDropParent } from '../asset-drop.js'
import { GALLERY_ROOT_ID } from '../gallery-state.js'

export type GalleryTreeNode = Omit<AssetTreeNode, 'nodeType'> & {
  nodeType: AssetTreeNode['nodeType'] | 'root'
}

const GALLERY_ROOT_NODE: GalleryTreeNode = {
  id: GALLERY_ROOT_ID,
  parentId: null,
  hasChildren: true,
  slug: null,
  slugPath: null,
  orderIndex: '',
  sortPath: '',
  name: '',
  assetId: null,
  nodeType: 'root',
}

export type GalleryDropAction =
  | { kind: 'none' }
  | { kind: 'moveFolderToRoot'; folderId: string }
  | { kind: 'moveFolder'; event: Extract<TreeDropEvent, { kind: 'move' }> }
  | { kind: 'dropAsset'; nodeRowId: string; parentId: string | null }

export function resolveGalleryDrop(
  event: TreeDropEvent,
  dataSource: TreeDataSource<GalleryTreeNode>,
): GalleryDropAction {
  if (event.kind !== 'move') return { kind: 'none' }
  const dragged = dataSource.getNode(event.draggedId)
  if (dragged) {
    if (dragged.nodeType !== 'folder') return { kind: 'none' }
    if (event.targetId === GALLERY_ROOT_ID) {
      return { kind: 'moveFolderToRoot', folderId: event.draggedId }
    }
    return { kind: 'moveFolder', event }
  }
  return {
    kind: 'dropAsset',
    nodeRowId: event.draggedId,
    parentId: resolveAssetDropParent(event, dataSource, GALLERY_ROOT_ID),
  }
}

export interface UseAssetGalleryTreeOptions {
  onDropAsset: (
    nodeRowId: string,
    parentId: string | null,
    parentName: string | null,
  ) => void
}

function useGalleryTreeActions(
  tree: ReturnType<typeof useAssetTree>,
  dataSource: TreeDataSource<GalleryTreeNode> | null,
  onDropAsset: UseAssetGalleryTreeOptions['onDropAsset'],
) {
  const latest = useRef({ tree, dataSource, onDropAsset })
  useEffect(() => {
    latest.current = { tree, dataSource, onDropAsset }
  }, [tree, dataSource, onDropAsset])

  const canDrag = useCallback(
    (node: GalleryTreeNode) =>
      node.nodeType === 'folder' && !latest.current.tree.isPending(node.id),
    [],
  )

  const canDrop = useCallback(
    (
      target: GalleryTreeNode,
      position: DropPosition,
      draggedId: string | null,
    ) => {
      const source = latest.current.dataSource
      return !!source && galleryCanDrop(target, position, draggedId, source)
    },
    [],
  )

  const handleDrop = useCallback((event: TreeDropEvent) => {
    const { tree: current, dataSource: source } = latest.current
    if (!source) return
    const action = resolveGalleryDrop(event, source)
    if (action.kind === 'moveFolderToRoot') {
      current.moveNode(action.folderId, null)
    } else if (action.kind === 'moveFolder') {
      current.handleDrop(action.event)
    } else if (action.kind === 'dropAsset') {
      const parent = action.parentId ? source.getNode(action.parentId) : null
      latest.current.onDropAsset(
        action.nodeRowId,
        action.parentId,
        parent?.name ?? null,
      )
    }
  }, [])

  const renameNode = useCallback((nodeId: string, name: string) => {
    const trimmed = name.trim()
    if (!trimmed) return
    void latest.current.tree.setNodeName(nodeId, trimmed)
  }, [])

  const deleteNode = useCallback(
    (nodeId: string) => latest.current.tree.deleteNode(nodeId),
    [],
  )

  return { canDrag, canDrop, handleDrop, renameNode, deleteNode }
}

export function useAssetGalleryTree({
  onDropAsset,
}: UseAssetGalleryTreeOptions) {
  const tree = useAssetTree()
  const dataSource = useMemo(
    () =>
      tree.dataSource
        ? withRootOption<GalleryTreeNode>(tree.dataSource, GALLERY_ROOT_NODE)
        : null,
    [tree.dataSource],
  )
  const actions = useGalleryTreeActions(tree, dataSource, onDropAsset)

  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set([GALLERY_ROOT_ID]),
  )
  const expandNode = useCallback((nodeId: string) => {
    setExpandedIds((prev) =>
      prev.has(nodeId) ? prev : new Set([...prev, nodeId]),
    )
  }, [])

  return {
    dataSource,
    loading: tree.loading,
    expandedIds,
    onExpandedChange: setExpandedIds,
    expandNode,
    ...actions,
  } as const
}
