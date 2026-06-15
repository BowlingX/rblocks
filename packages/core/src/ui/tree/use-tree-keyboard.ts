import { type FocusEvent, type KeyboardEvent, useCallback, useRef } from 'react'

import type { FlatTreeNode } from './use-flat-tree.js'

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
    setSelectedId(focusedId)
    onSelectChange?.(focusedId)
  }, [focusedId, onNodeActivate, setSelectedId, onSelectChange])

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

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (isEditing) return
      const currentNode = focusedId ? getNodeById(focusedId) : null

      switch (event.key) {
        case 'F2': {
          if (focusedId && setEditingId) {
            const allowed = canRenameById ? canRenameById(focusedId) : true
            if (allowed) {
              event.preventDefault()
              setEditingId(focusedId)
            }
          }
          break
        }

        case 'ArrowDown': {
          event.preventDefault()
          event.stopPropagation() // Prevent any parent scroll handling
          focusNext()
          break
        }

        case 'ArrowUp': {
          event.preventDefault()
          event.stopPropagation() // Prevent any parent scroll handling
          focusPrev()
          break
        }

        case 'ArrowRight': {
          event.preventDefault()
          expandFocused()
          break
        }

        case 'ArrowLeft': {
          event.preventDefault()
          collapseFocused()
          break
        }

        case 'Enter':
        case ' ': {
          event.preventDefault()
          activateFocusedNode()
          break
        }

        case 'Home': {
          event.preventDefault()
          event.stopPropagation() // Prevent any parent scroll handling
          if (flatNodes.length > 0) {
            focusNodeAtIndex(0)
          }
          break
        }

        case 'End': {
          event.preventDefault()
          event.stopPropagation() // Prevent any parent scroll handling
          if (flatNodes.length > 0) {
            focusNodeAtIndex(flatNodes.length - 1)
          }
          break
        }

        case '*': {
          event.preventDefault()
          // Expand all siblings at current level
          if (currentNode?.parentId) {
            // Find all siblings (nodes with same parent and depth)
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
            // Root level - expand all root nodes
            for (const node of flatNodes) {
              if (node.depth === 0 && node.hasChildren && !node.isExpanded) {
                expand(node.id)
              }
            }
          }
          break
        }

        default: {
          // Type-ahead search for printable characters
          if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
            handleTypeAhead(event.key)
          }
          break
        }
      }
    },
    [
      focusedId,
      isEditing,
      setEditingId,
      canRenameById,
      getNodeById,
      flatNodes,
      focusNodeAtIndex,
      focusNext,
      focusPrev,
      expand,
      expandFocused,
      collapseFocused,
      activateFocusedNode,
      handleTypeAhead,
    ],
  )

  const handleSearchKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (isEditing) return

      switch (event.key) {
        case 'ArrowDown': {
          event.preventDefault()
          focusNext()
          break
        }

        case 'ArrowUp': {
          event.preventDefault()
          focusPrev()
          break
        }

        case 'ArrowRight': {
          event.preventDefault()
          expandFocused()
          break
        }

        case 'ArrowLeft': {
          event.preventDefault()
          collapseFocused()
          break
        }

        case 'Enter': {
          if (focusedId) {
            event.preventDefault()
            activateFocusedNode()
          }
          break
        }

        default: {
          break
        }
      }
    },
    [
      isEditing,
      focusedId,
      focusNext,
      focusPrev,
      expandFocused,
      collapseFocused,
      activateFocusedNode,
    ],
  )

  return { handleKeyDown, handleSearchKeyDown, handleFocus }
}
