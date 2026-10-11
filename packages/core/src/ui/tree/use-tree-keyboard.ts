import {
  type FocusEvent,
  type KeyboardEvent,
  useCallback,
  useMemo,
  useRef,
} from 'react'

import { useTimeout } from '#utils/use-timeout.js'

import type { FlatTreeNode } from './use-flat-tree.js'

import { activateTreeNode } from './tree-activation.js'

type KeyAction = (event: KeyboardEvent) => void

const TYPE_AHEAD_RESET_MS = 500

const prevent =
  (action: () => void, stopPropagation = false): KeyAction =>
  (event) => {
    event.preventDefault()
    if (stopPropagation) event.stopPropagation()
    action()
  }

function findTypeAheadMatch(
  flatNodes: FlatTreeNode[],
  query: string,
  currentIndex: number,
  getNodeLabel: (id: string) => string,
) {
  const normalizedQuery = query.toLowerCase()
  for (let i = 0; i < flatNodes.length; i++) {
    const index = (currentIndex + 1 + i) % flatNodes.length
    const node = flatNodes[index]
    if (
      node &&
      getNodeLabel(node.id).toLowerCase().startsWith(normalizedQuery)
    ) {
      return index
    }
  }
  return -1
}

function collapsedSiblingIds(flatNodes: FlatTreeNode[], node: FlatTreeNode) {
  if (!node.parentId && node.depth !== 0) return []
  const isSibling = (other: FlatTreeNode) =>
    node.parentId ? other.parentId === node.parentId : other.depth === 0
  return flatNodes
    .filter(
      (other) => isSibling(other) && other.hasChildren && !other.isExpanded,
    )
    .map((other) => other.id)
}

function useTypeAhead(
  flatNodes: FlatTreeNode[],
  currentIndex: number,
  focusNodeAtIndex: (index: number) => void,
  getNodeLabel: (id: string) => string,
) {
  const { schedule } = useTimeout()
  const queryRef = useRef('')

  return useCallback(
    (char: string) => {
      queryRef.current += char
      const matchIndex = findTypeAheadMatch(
        flatNodes,
        queryRef.current,
        currentIndex,
        getNodeLabel,
      )
      if (matchIndex >= 0) focusNodeAtIndex(matchIndex)
      schedule(() => {
        queryRef.current = ''
      }, TYPE_AHEAD_RESET_MS)
    },
    [flatNodes, currentIndex, focusNodeAtIndex, getNodeLabel, schedule],
  )
}

interface UseTreeKeyboardOptions {
  /** All visible flat nodes */
  flatNodes: FlatTreeNode[]
  /** Currently focused node ID */
  focusedId: string | null
  /** Currently selected node ID */
  selectedId: string | null
  /** Whether a row is being inline-renamed (suppresses navigation keys). */
  isEditing?: boolean
  /** Set focused node */
  setFocusedId: (id: string | null) => void
  /** Set selected node */
  setSelectedId: (id: string | null) => void
  /** Start inline-editing a node */
  setEditingId?: (id: string | null) => void
  /** Resolve whether a node is allowed to enter inline-rename mode. */
  canRenameById?: (id: string) => boolean
  /** Expand a node */
  expand: (id: string) => void
  /** Collapse a node */
  collapse: (id: string) => void
  /** Scroll to node index */
  scrollToIndex: (index: number) => void
  /** Callback when selection changes */
  onSelectChange?: (id: string | null) => void
  /** Restrict which nodes can be selected; unselectable nodes toggle expansion instead */
  canSelect?: (id: string) => boolean
  /**
   * Custom action for Enter/Space on the focused node. When provided it
   * replaces the default select behaviour (used e.g. by checkable trees to
   * toggle the row's checkbox instead of selecting it).
   */
  onNodeActivate?: (id: string) => void
  /** Get node by ID */
  getNodeById: (id: string) => FlatTreeNode | undefined
  /** Display label of a node, matched by type-ahead */
  getNodeLabel: (id: string) => string
  /** Get node index */
  getNodeIndex: (id: string) => number
}

function useFocusMoves({
  flatNodes,
  focusedId,
  getNodeIndex,
  scrollToIndex,
  setFocusedId,
  expand,
  collapse,
}: UseTreeKeyboardOptions) {
  const focusedIndex = focusedId ? getNodeIndex(focusedId) : -1

  const focusNodeAtIndex = useCallback(
    (index: number) => {
      const node = flatNodes[index]
      if (!node) return
      scrollToIndex(index)
      setFocusedId(node.id)
    },
    [flatNodes, setFocusedId, scrollToIndex],
  )

  const expandFocused = useCallback(() => {
    const currentNode = flatNodes[focusedIndex]
    if (!currentNode?.hasChildren) return
    if (!currentNode.isExpanded) {
      expand(currentNode.id)
      return
    }
    const nextNode = flatNodes[focusedIndex + 1]
    if (nextNode && nextNode.depth > currentNode.depth) {
      focusNodeAtIndex(focusedIndex + 1)
    }
  }, [flatNodes, focusedIndex, expand, focusNodeAtIndex])

  const collapseFocused = useCallback(() => {
    const currentNode = flatNodes[focusedIndex]
    if (!currentNode) return
    if (currentNode.hasChildren && currentNode.isExpanded) {
      collapse(currentNode.id)
    } else if (currentNode.parentId) {
      focusNodeAtIndex(getNodeIndex(currentNode.parentId))
    }
  }, [flatNodes, focusedIndex, getNodeIndex, collapse, focusNodeAtIndex])

  return { focusedIndex, focusNodeAtIndex, expandFocused, collapseFocused }
}

type FocusMoves = ReturnType<typeof useFocusMoves>

function useActivateFocused({
  focusedId,
  onNodeActivate,
  canSelect,
  getNodeById,
  expand,
  collapse,
  setSelectedId,
  onSelectChange,
}: UseTreeKeyboardOptions) {
  return useCallback(() => {
    if (!focusedId) return
    if (onNodeActivate) {
      onNodeActivate(focusedId)
      return
    }
    const node = getNodeById(focusedId)
    activateTreeNode(
      { id: focusedId, hasChildren: node?.hasChildren ?? false },
      {
        canSelect,
        toggleExpanded: node?.isExpanded ? collapse : expand,
        setSelectedId,
        onSelectChange,
      },
    )
  }, [
    focusedId,
    onNodeActivate,
    canSelect,
    getNodeById,
    expand,
    collapse,
    setSelectedId,
    onSelectChange,
  ])
}

function useTreeKeyActions(
  {
    focusedId,
    setEditingId,
    canRenameById,
    flatNodes,
    expand,
  }: UseTreeKeyboardOptions,
  {
    focusedIndex,
    focusNodeAtIndex,
    expandFocused,
    collapseFocused,
  }: FocusMoves,
  activateFocusedNode: () => void,
) {
  return useMemo<Record<string, KeyAction>>(
    () => ({
      F2: (event) => {
        if (!focusedId || !setEditingId) return
        if (canRenameById && !canRenameById(focusedId)) return
        event.preventDefault()
        setEditingId(focusedId)
      },
      ArrowDown: prevent(() => focusNodeAtIndex(focusedIndex + 1), true),
      ArrowUp: prevent(() => focusNodeAtIndex(focusedIndex - 1), true),
      ArrowRight: prevent(expandFocused),
      ArrowLeft: prevent(collapseFocused),
      Enter: prevent(activateFocusedNode),
      ' ': prevent(activateFocusedNode),
      Home: prevent(() => focusNodeAtIndex(0), true),
      End: prevent(() => focusNodeAtIndex(flatNodes.length - 1), true),
      '*': prevent(() => {
        const node = flatNodes[focusedIndex]
        if (!node) return
        for (const id of collapsedSiblingIds(flatNodes, node)) expand(id)
      }),
    }),
    [
      focusedId,
      focusedIndex,
      setEditingId,
      canRenameById,
      flatNodes,
      expand,
      expandFocused,
      collapseFocused,
      activateFocusedNode,
      focusNodeAtIndex,
    ],
  )
}

function useSearchKeyActions(
  focusedId: string | null,
  {
    focusedIndex,
    focusNodeAtIndex,
    expandFocused,
    collapseFocused,
  }: FocusMoves,
  activateFocusedNode: () => void,
) {
  return useMemo<Record<string, KeyAction>>(
    () => ({
      ArrowDown: prevent(() => focusNodeAtIndex(focusedIndex + 1)),
      ArrowUp: prevent(() => focusNodeAtIndex(focusedIndex - 1)),
      ArrowRight: prevent(expandFocused),
      ArrowLeft: prevent(collapseFocused),
      Enter: (event) => {
        if (focusedId) prevent(activateFocusedNode)(event)
      },
    }),
    [
      focusedId,
      focusedIndex,
      focusNodeAtIndex,
      expandFocused,
      collapseFocused,
      activateFocusedNode,
    ],
  )
}

/**
 * Hook for handling keyboard navigation in the tree.
 * Implements ARIA tree pattern keyboard interactions.
 */
export function useTreeKeyboard(options: UseTreeKeyboardOptions) {
  const {
    flatNodes,
    focusedId,
    selectedId,
    isEditing,
    getNodeIndex,
    getNodeLabel,
  } = options
  const moves = useFocusMoves(options)
  const { focusNodeAtIndex } = moves
  const activateFocusedNode = useActivateFocused(options)
  const handleTypeAhead = useTypeAhead(
    flatNodes,
    moves.focusedIndex,
    focusNodeAtIndex,
    getNodeLabel,
  )
  const treeKeyActions = useTreeKeyActions(options, moves, activateFocusedNode)
  const searchKeyActions = useSearchKeyActions(
    focusedId,
    moves,
    activateFocusedNode,
  )

  const handleFocus = useCallback(
    (event: FocusEvent) => {
      if (event.target !== event.currentTarget) return
      if (focusedId !== null || flatNodes.length === 0) return
      const selectedIndex = selectedId ? getNodeIndex(selectedId) : -1
      focusNodeAtIndex(Math.max(selectedIndex, 0))
    },
    [focusedId, selectedId, flatNodes.length, getNodeIndex, focusNodeAtIndex],
  )

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (isEditing || event.altKey) return
      const action = treeKeyActions[event.key]
      if (action) {
        action(event)
        return
      }
      if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
        handleTypeAhead(event.key)
      }
    },
    [isEditing, treeKeyActions, handleTypeAhead],
  )

  const handleSearchKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (isEditing) return
      searchKeyActions[event.key]?.(event)
    },
    [isEditing, searchKeyActions],
  )

  return { handleKeyDown, handleSearchKeyDown, handleFocus }
}
