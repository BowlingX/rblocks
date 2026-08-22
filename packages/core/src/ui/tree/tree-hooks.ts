'use client'

import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'

import { useStore } from 'zustand'
import { useShallow } from 'zustand/shallow'

import type { TreeNode } from './tree-data-source.js'
import type { TreeStore } from './tree-store.js'

import { useTreeContext } from './tree-context.js'

export function useTreeStore<T>(selector: (state: TreeStore) => T) {
  const { store } = useTreeContext()
  return useStore(store, selector)
}

export function useTreeState() {
  const { store } = useTreeContext()
  return useStore(
    store,
    useShallow((s) => ({
      expandedIds: s.expandedIds,
      selectedId: s.selectedId,
      hoveredId: s.hoveredId,
      focusedId: s.focusedId,
      filterText: s.filterText,
      isDragging: s.isDragging,
      draggedId: s.draggedId,
    })),
  )
}

export function useTreeActions() {
  const { store } = useTreeContext()
  return useStore(
    store,
    useShallow((s) => ({
      toggleExpanded: s.toggleExpanded,
      setExpanded: s.setExpanded,
      expand: s.expand,
      collapse: s.collapse,
      expandAncestors: s.expandAncestors,
      setSelectedId: s.setSelectedId,
      setHoveredId: s.setHoveredId,
      setFocusedId: s.setFocusedId,
      setEditingId: s.setEditingId,
      setFilterText: s.setFilterText,
      setDragging: s.setDragging,
    })),
  )
}

/**
 * Hook to get callbacks for selecting and scrolling to a node.
 * Useful for external navigation (e.g., selecting from outside the tree).
 */
export function useTreeNavigation() {
  const ctx = useTreeContext()
  const { store, getNodeIndex, getAncestorIds, scrollToIndex, onSelectChange } =
    ctx
  const storeRef = useRef(store)
  useEffect(() => {
    storeRef.current = store
  }, [store])

  const selectNode = useCallback(
    (nodeId: string) => {
      const state = storeRef.current.getState()

      const ancestors = getAncestorIds(nodeId)
      if (ancestors.length > 0) {
        state.expandAncestors(ancestors)
      }

      state.setSelectedId(nodeId)

      onSelectChange?.(nodeId)

      setTimeout(() => {
        const index = getNodeIndex(nodeId)
        if (index >= 0) {
          scrollToIndex(index)
        }
      }, 0)
    },
    [getAncestorIds, getNodeIndex, scrollToIndex, onSelectChange],
  )

  return { selectNode }
}

/**
 * Hook to reactively subscribe to a specific node's data changes.
 * Re-renders only when the node's props change, not on tree structure changes.
 */
export function useTreeNodeData<TNode extends TreeNode = TreeNode>(
  nodeId: string,
) {
  const { dataSource } = useTreeContext<TNode>()
  const cacheRef = useRef<{
    node: TNode | null
    version: number
    nodeId: string
  }>({
    node: null,
    version: -1,
    nodeId: '',
  })
  const versionRef = useRef(0)

  const subscribe = useCallback(
    (callback: () => void) => {
      if (!dataSource.subscribeToNode) {
        return () => {}
      }
      const wrappedCallback = () => {
        versionRef.current++
        callback()
      }
      return dataSource.subscribeToNode(nodeId, wrappedCallback)
    },
    [dataSource, nodeId],
  )

  const getSnapshot = useCallback(() => {
    if (cacheRef.current.nodeId !== nodeId) {
      cacheRef.current = { node: null, version: -1, nodeId }
      versionRef.current = 0
    }

    if (cacheRef.current.version === versionRef.current) {
      return cacheRef.current.node
    }

    const node = dataSource.getNode(nodeId)
    cacheRef.current = { node, version: versionRef.current, nodeId }
    return node
  }, [dataSource, nodeId])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
