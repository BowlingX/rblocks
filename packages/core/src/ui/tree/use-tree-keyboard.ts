import {
  type FocusEvent,
  type KeyboardEvent,
  useCallback,
  useMemo,
  useRef,
} from 'react'

import type { FlatTreeNode } from './use-flat-tree.js'

type KeyAction = (event: KeyboardEvent) => void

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
  /** Get node index */
  getNodeIndex: (id: string) => number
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
    setFocusedId,
    setSelectedId,
    setEditingId,
    canRenameById,
    expand,
    collapse,
    scrollToIndex,
    onSelectChange,
    canSelect,
    onNodeActivate,
    getNodeById,
    getNodeIndex,
  } = options

  const typeAheadRef = useRef({
    query: '',
    timeout: null as ReturnType<typeof setTimeout> | null,
  })

  const focusNodeAtIndex = useCallback(
    (index: number) => {
      if (index >= 0 && index < flatNodes.length) {
        const node = flatNodes[index]
        if (!node) return
        scrollToIndex(index)
        setFocusedId(node.id)
      }
    },
    [flatNodes, setFocusedId, scrollToIndex],
  )

  const focusNext = useCallback(() => {
    const currentIndex = focusedId ? getNodeIndex(focusedId) : -1
    if (currentIndex < flatNodes.length - 1) {
      focusNodeAtIndex(currentIndex + 1)
    }
  }, [focusedId, getNodeIndex, flatNodes.length, focusNodeAtIndex])

  const focusPrev = useCallback(() => {
    const currentIndex = focusedId ? getNodeIndex(focusedId) : -1
    if (currentIndex > 0) {
      focusNodeAtIndex(currentIndex - 1)
    }
  }, [focusedId, getNodeIndex, focusNodeAtIndex])

  const activateFocusedNode = useCallback(() => {
    if (!focusedId) return
    if (onNodeActivate) {
      onNodeActivate(focusedId)
      return
    }
    if (canSelect && !canSelect(focusedId)) {
      const node = getNodeById(focusedId)
      if (!node?.hasChildren) return
      if (node.isExpanded) {
        collapse(focusedId)
      } else {
        expand(focusedId)
      }
      return
    }
    setSelectedId(focusedId)
    onSelectChange?.(focusedId)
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

  const expandFocused = useCallback(() => {
    const currentNode = focusedId ? getNodeById(focusedId) : null
    if (!currentNode?.hasChildren) return
    if (!currentNode.isExpanded) {
      expand(currentNode.id)
      return
    }
    const nextIndex = getNodeIndex(currentNode.id) + 1
    const nextNode = flatNodes[nextIndex]
    if (nextNode && nextNode.depth > currentNode.depth) {
      focusNodeAtIndex(nextIndex)
    }
  }, [
    focusedId,
    getNodeById,
    getNodeIndex,
    expand,
    flatNodes,
    focusNodeAtIndex,
  ])

  const collapseFocused = useCallback(() => {
    const currentNode = focusedId ? getNodeById(focusedId) : null
    if (!currentNode) return
    if (currentNode.hasChildren && currentNode.isExpanded) {
      collapse(currentNode.id)
    } else if (currentNode.parentId) {
      const parentIndex = getNodeIndex(currentNode.parentId)
      if (parentIndex >= 0) focusNodeAtIndex(parentIndex)
    }
  }, [focusedId, getNodeById, getNodeIndex, collapse, focusNodeAtIndex])

  const handleFocus = useCallback(
    (event: FocusEvent) => {
      if (event.target !== event.currentTarget) return
      if (focusedId !== null || flatNodes.length === 0) return
      const selectedIndex = selectedId ? getNodeIndex(selectedId) : -1
      focusNodeAtIndex(Math.max(selectedIndex, 0))
    },
    [focusedId, selectedId, flatNodes.length, getNodeIndex, focusNodeAtIndex],
  )

  const findFirstMatchingNode = useCallback(
    (query: string): number => {
      const normalizedQuery = query.toLowerCase()
      const currentIndex = focusedId ? getNodeIndex(focusedId) : -1

      for (let i = 0; i < flatNodes.length; i++) {
        const index = (currentIndex + 1 + i) % flatNodes.length
        const node = flatNodes[index]
        if (!node) continue
        if (node.id.toLowerCase().startsWith(normalizedQuery)) {
          return index
        }
      }
      return -1
    },
    [flatNodes, focusedId, getNodeIndex],
  )

  const handleTypeAhead = useCallback(
    (char: string) => {
      if (typeAheadRef.current.timeout) {
        clearTimeout(typeAheadRef.current.timeout)
      }

      typeAheadRef.current.query += char

      const matchIndex = findFirstMatchingNode(typeAheadRef.current.query)
      if (matchIndex >= 0) {
        focusNodeAtIndex(matchIndex)
      }

      // Clear query after 500ms of inactivity
      typeAheadRef.current.timeout = setTimeout(() => {
        typeAheadRef.current.query = ''
      }, 500)
    },
    [findFirstMatchingNode, focusNodeAtIndex],
  )

  const startRename = useCallback(
    (event: KeyboardEvent) => {
      if (focusedId && setEditingId) {
        const allowed = canRenameById ? canRenameById(focusedId) : true
        if (allowed) {
          event.preventDefault()
          setEditingId(focusedId)
        }
      }
    },
    [focusedId, setEditingId, canRenameById],
  )

  const expandSiblings = useCallback(() => {
    const currentNode = focusedId ? getNodeById(focusedId) : null
    if (currentNode?.parentId) {
      for (const node of flatNodes) {
        if (
          node.parentId === currentNode.parentId &&
          node.hasChildren &&
          !node.isExpanded
        ) {
          expand(node.id)
        }
      }
    } else if (currentNode && currentNode.depth === 0) {
      for (const node of flatNodes) {
        if (node.depth === 0 && node.hasChildren && !node.isExpanded) {
          expand(node.id)
        }
      }
    }
  }, [focusedId, getNodeById, flatNodes, expand])

  const treeKeyActions = useMemo<Record<string, KeyAction>>(
    () => ({
      F2: startRename,
      ArrowDown: (event) => {
        event.preventDefault()
        event.stopPropagation()
        focusNext()
      },
      ArrowUp: (event) => {
        event.preventDefault()
        event.stopPropagation()
        focusPrev()
      },
      ArrowRight: (event) => {
        event.preventDefault()
        expandFocused()
      },
      ArrowLeft: (event) => {
        event.preventDefault()
        collapseFocused()
      },
      Enter: (event) => {
        event.preventDefault()
        activateFocusedNode()
      },
      ' ': (event) => {
        event.preventDefault()
        activateFocusedNode()
      },
      Home: (event) => {
        event.preventDefault()
        event.stopPropagation()
        if (flatNodes.length > 0) focusNodeAtIndex(0)
      },
      End: (event) => {
        event.preventDefault()
        event.stopPropagation()
        if (flatNodes.length > 0) focusNodeAtIndex(flatNodes.length - 1)
      },
      '*': (event) => {
        event.preventDefault()
        expandSiblings()
      },
    }),
    [
      startRename,
      focusNext,
      focusPrev,
      expandFocused,
      collapseFocused,
      activateFocusedNode,
      flatNodes.length,
      focusNodeAtIndex,
      expandSiblings,
    ],
  )

  const searchKeyActions = useMemo<Record<string, KeyAction>>(
    () => ({
      ArrowDown: (event) => {
        event.preventDefault()
        focusNext()
      },
      ArrowUp: (event) => {
        event.preventDefault()
        focusPrev()
      },
      ArrowRight: (event) => {
        event.preventDefault()
        expandFocused()
      },
      ArrowLeft: (event) => {
        event.preventDefault()
        collapseFocused()
      },
      Enter: (event) => {
        if (focusedId) {
          event.preventDefault()
          activateFocusedNode()
        }
      },
    }),
    [
      focusNext,
      focusPrev,
      expandFocused,
      collapseFocused,
      focusedId,
      activateFocusedNode,
    ],
  )

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (isEditing) return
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
