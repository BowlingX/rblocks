import { type RefObject, useCallback, useRef } from 'react'

import type { TreeNode } from './tree-data-source.js'
import type { TreeProps } from './tree.js'

import { useControlledTreeSync } from './use-controlled-tree-sync.js'
import { useFilterAutoExpand } from './use-filter-auto-expand.js'
import { useFlatTree } from './use-flat-tree.js'
import { useNodeResolvers } from './use-node-resolvers.js'
import { useScrollToSelection } from './use-scroll-to-selection.js'
import { useTreeStoreState } from './use-tree-store-state.js'
import {
  TREE_DESCRIBED_ITEM_HEIGHT,
  TREE_ITEM_HEIGHT,
  useTreeVirtualizer,
} from './use-tree-virtualizer.js'

type TreeStoreState = ReturnType<typeof useTreeStoreState>
type TreeView = ReturnType<typeof useTreeView>

/** The tree's store, kept in sync with the controlled props. */
export function useSyncedTreeState<TNode extends TreeNode>(
  props: TreeProps<TNode>,
) {
  const state = useTreeStoreState(props.defaultExpandedIds)
  useControlledTreeSync({
    store: state.store,
    controlledSelectedId: props.selectedId,
    controlledHoveredId: props.hoveredId,
    controlledExpandedIds: props.expandedIds,
    controlledEditingId: props.editingId,
    editingId: state.editingId,
    expandedIds: state.expandedIds,
    onEditingIdChange: props.onEditingIdChange,
    onExpandedChange: props.onExpandedChange,
  })
  return state
}

/** Selection and hover callbacks; scrolls to controlled selections made outside the tree. */
export function useTreeSelectionHandlers(
  {
    selectedId,
    onSelectChange,
    onHoverChange,
  }: Pick<TreeProps, 'selectedId' | 'onSelectChange' | 'onHoverChange'>,
  { store, setHoveredId }: Pick<TreeStoreState, 'store' | 'setHoveredId'>,
  {
    getNodeIndex,
    getAncestorIds,
    virtualizer,
  }: Pick<TreeView, 'getNodeIndex' | 'getAncestorIds' | 'virtualizer'>,
) {
  const internalSelectionRef = useRef<string | null>(null)
  useScrollToSelection({
    store,
    controlledSelectedId: selectedId,
    internalSelectionRef,
    getNodeIndex,
    getAncestorIds,
    virtualizer,
  })

  const handleSelectChange = useCallback(
    (id: string | null) => {
      internalSelectionRef.current = id
      onSelectChange?.(id)
    },
    [onSelectChange],
  )

  const handleHoverChange = useCallback(
    (id: string | null) => {
      setHoveredId(id)
      onHoverChange?.(id)
    },
    [onHoverChange, setHoveredId],
  )

  return { handleSelectChange, handleHoverChange }
}

/** Resolves, flattens and virtualizes the visible rows of the tree. */
export function useTreeView<TNode extends TreeNode>(
  props: TreeProps<TNode>,
  { store, expandedIds, filterText, draggedId }: TreeStoreState,
  treeRef: RefObject<HTMLDivElement | null>,
) {
  const { dataSource, rootId = 'root', readOnly = false } = props
  const resolvers = useNodeResolvers(dataSource, {
    getNodeLabel: props.getNodeLabel,
    getNodeIcon: props.getNodeIcon,
    getNodeDescription: props.getNodeDescription,
    canRename: props.canRename,
    onRename: props.onRename,
    readOnly,
  })
  const flat = useFlatTree(dataSource, {
    expandedIds,
    filterText,
    rootId,
    getNodeLabel: resolvers.getNodeLabel,
  })

  useFilterAutoExpand({
    store,
    filterExpandedIds: flat.filterExpandedIds,
    expandedIds,
  })

  const itemHeight = props.getNodeDescription
    ? TREE_DESCRIBED_ITEM_HEIGHT
    : TREE_ITEM_HEIGHT
  const { virtualizer, scrollToIndex } = useTreeVirtualizer(
    treeRef,
    flat.nodes.length,
    draggedId === null ? -1 : flat.getNodeIndex(draggedId),
    itemHeight,
  )

  return { ...resolvers, ...flat, itemHeight, virtualizer, scrollToIndex }
}
