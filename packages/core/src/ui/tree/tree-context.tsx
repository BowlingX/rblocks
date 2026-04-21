'use client'

import React, {
  type ReactNode,
  createContext,
  use,
  useCallback,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react'

import { useStore } from 'zustand'
import { useShallow } from 'zustand/shallow'

import type { TreeDataSource, TreeNode } from './tree-data-source.js'
import type { TreeStore, TreeStoreApi } from './tree-store.js'
import type { FlatTreeNode } from './use-flat-tree.js'

export type DropPosition = 'before' | 'after' | 'inside'

export type TreeDropEvent =
  | {
      kind: 'move'
      draggedId: string
      targetId: string
      position: DropPosition
    }
  | {
      kind: 'create'
      componentType: string
      targetId: string
      position: DropPosition
    }

export interface TreeContextValue<TNode extends TreeNode = TreeNode> {
  /** The data source providing tree data */
  dataSource: TreeDataSource<TNode>
  /** Zustand store API */
  store: TreeStoreApi
  /** Flattened tree nodes */
  flatNodes: FlatTreeNode[]
  /** Get node by ID */
  getNodeById: (nodeId: string) => FlatTreeNode | undefined
  /** Get node index in flat list */
  getNodeIndex: (nodeId: string) => number
  /** Get ancestor IDs */
  getAncestorIds: (nodeId: string) => string[]
  /** Get node label for display */
  getNodeLabel: (nodeId: string) => string
  /** Get node icon */
  getNodeIcon?: (nodeId: string) => ReactNode
  /** Render action buttons for a node */
  renderNodeActions?: (nodeId: string) => ReactNode
  /** Whether drag and drop is enabled */
  enableDragDrop: boolean
  /** Whether tree is read-only */
  readOnly: boolean
  /** Callback when drop occurs */
  onDrop?: (event: TreeDropEvent) => void
  /** Callback when selection changes */
  onSelectChange?: (nodeId: string | null) => void
  /** Callback when hover changes */
  onHoverChange?: (nodeId: string | null) => void
  /** Virtualizer scroll to index function */
  scrollToIndex: (index: number) => void
  /** Ref to the tree container for focus management */
  treeRef: React.RefObject<HTMLDivElement | null>
  /** Handler for native drag start */
  handleDragStart?: (
    event: React.DragEvent<HTMLDivElement>,
    nodeId: string,
  ) => void
}

const TreeContext = createContext<TreeContextValue | null>(null)

export function useTreeContext<TNode extends TreeNode = TreeNode>() {
  const ctx = use(TreeContext) as TreeContextValue<TNode> | null
  if (!ctx) {
    throw new Error('useTreeContext must be used within a Tree component')
  }
  return ctx
}

export function useTreeStore<T>(selector: (state: TreeStore) => T): T {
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
      setFilterText: s.setFilterText,
      setDragging: s.setDragging,
    })),
  )
}

interface TreeProviderProps<TNode extends TreeNode> {
  dataSource: TreeDataSource<TNode>
  store: TreeStoreApi
  flatNodes: FlatTreeNode[]
  getNodeById: (nodeId: string) => FlatTreeNode | undefined
  getNodeIndex: (nodeId: string) => number
  getAncestorIds: (nodeId: string) => string[]
  getNodeLabel: (nodeId: string) => string
  getNodeIcon?: (nodeId: string) => ReactNode
  renderNodeActions?: (nodeId: string) => ReactNode
  enableDragDrop: boolean
  readOnly: boolean
  onDrop?: (event: TreeDropEvent) => void
  onSelectChange?: (nodeId: string | null) => void
  onHoverChange?: (nodeId: string | null) => void
  scrollToIndex: (index: number) => void
  treeRef: React.RefObject<HTMLDivElement | null>
  handleDragStart?: (
    event: React.DragEvent<HTMLDivElement>,
    nodeId: string,
  ) => void
  children: ReactNode
}

export function TreeProvider<TNode extends TreeNode>({
  dataSource,
  store,
  flatNodes,
  getNodeById,
  getNodeIndex,
  getAncestorIds,
  getNodeLabel,
  getNodeIcon,
  renderNodeActions,
  enableDragDrop,
  readOnly,
  onDrop,
  onSelectChange,
  onHoverChange,
  scrollToIndex,
  treeRef,
  handleDragStart,
  children,
}: TreeProviderProps<TNode>) {
  const value = useMemo<TreeContextValue<TNode>>(
    () => ({
      dataSource,
      store,
      flatNodes,
      getNodeById,
      getNodeIndex,
      getAncestorIds,
      getNodeLabel,
      getNodeIcon,
      renderNodeActions,
      enableDragDrop,
      readOnly,
      onDrop,
      onSelectChange,
      onHoverChange,
      scrollToIndex,
      treeRef,
      handleDragStart,
    }),
    [
      dataSource,
      store,
      flatNodes,
      getNodeById,
      getNodeIndex,
      getAncestorIds,
      getNodeLabel,
      getNodeIcon,
      renderNodeActions,
      enableDragDrop,
      readOnly,
      onDrop,
      onSelectChange,
      onHoverChange,
      scrollToIndex,
      treeRef,
      handleDragStart,
    ],
  )

  return (
    <TreeContext.Provider value={value as unknown as TreeContextValue}>
      {children}
    </TreeContext.Provider>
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
  storeRef.current = store

  const selectNode = useCallback(
    (nodeId: string) => {
      const state = storeRef.current.getState()

      // Expand all ancestors first
      const ancestors = getAncestorIds(nodeId)
      if (ancestors.length > 0) {
        state.expandAncestors(ancestors)
      }

      // Set selection
      state.setSelectedId(nodeId)

      // Notify external handler
      onSelectChange?.(nodeId)

      // Need to wait for state update before getting index
      // Using setTimeout to allow React to process the state update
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
): TNode | null {
  const { dataSource } = useTreeContext<TNode>()
  // Cache the snapshot to avoid creating new objects on every render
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
    // Invalidate cache if nodeId changed
    if (cacheRef.current.nodeId !== nodeId) {
      cacheRef.current = { node: null, version: -1, nodeId }
      versionRef.current = 0
    }

    // Return cached value if version hasn't changed
    if (cacheRef.current.version === versionRef.current) {
      return cacheRef.current.node
    }

    // Fetch and cache the new value
    const node = dataSource.getNode(nodeId)
    cacheRef.current = { node, version: versionRef.current, nodeId }
    return node
  }, [dataSource, nodeId])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
