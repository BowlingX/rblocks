import { type KeyboardEvent, useCallback, useRef } from 'react';
import type { FlatTreeNode } from './use-flat-tree';

interface UseTreeKeyboardOptions {
  /** All visible flat nodes */
  flatNodes: FlatTreeNode[];
  /** Currently focused node ID */
  focusedId: string | null;
  /** Currently selected node ID */
  selectedId: string | null;
  /** Set focused node */
  setFocusedId: (id: string | null) => void;
  /** Set selected node */
  setSelectedId: (id: string | null) => void;
  /** Expand a node */
  expand: (id: string) => void;
  /** Collapse a node */
  collapse: (id: string) => void;
  /** Scroll to node index */
  scrollToIndex: (index: number) => void;
  /** Callback when selection changes */
  onSelectChange?: (id: string | null) => void;
  /** Get node by ID */
  getNodeById: (id: string) => FlatTreeNode | undefined;
  /** Get node index */
  getNodeIndex: (id: string) => number;
}

/**
 * Hook for handling keyboard navigation in the tree.
 * Implements ARIA tree pattern keyboard interactions.
 */
export function useTreeKeyboard(options: UseTreeKeyboardOptions) {
  const {
    flatNodes,
    focusedId,
    setFocusedId,
    setSelectedId,
    expand,
    collapse,
    scrollToIndex,
    onSelectChange,
    getNodeById,
    getNodeIndex,
  } = options;

  // Type-ahead search state
  const typeAheadRef = useRef({
    query: '',
    timeout: null as ReturnType<typeof setTimeout> | null,
  });

  const focusNodeAtIndex = useCallback(
    (index: number) => {
      if (index >= 0 && index < flatNodes.length) {
        const node = flatNodes[index];
        // Scroll first to ensure the node is visible before updating focus state
        scrollToIndex(index);
        setFocusedId(node.id);
      }
    },
    [flatNodes, setFocusedId, scrollToIndex],
  );

  const selectFocusedNode = useCallback(() => {
    if (focusedId) {
      setSelectedId(focusedId);
      onSelectChange?.(focusedId);
    }
  }, [focusedId, setSelectedId, onSelectChange]);

  const findFirstMatchingNode = useCallback(
    (query: string): number => {
      const normalizedQuery = query.toLowerCase();
      // Start search from current focused index + 1, wrap around
      const currentIndex = focusedId ? getNodeIndex(focusedId) : -1;

      for (let i = 0; i < flatNodes.length; i++) {
        const index = (currentIndex + 1 + i) % flatNodes.length;
        const node = flatNodes[index];
        // Get label from somewhere - we'll need to pass getNodeLabel
        // For now, just use the ID as a fallback
        if (node.id.toLowerCase().startsWith(normalizedQuery)) {
          return index;
        }
      }
      return -1;
    },
    [flatNodes, focusedId, getNodeIndex],
  );

  const handleTypeAhead = useCallback(
    (char: string) => {
      // Clear existing timeout
      if (typeAheadRef.current.timeout) {
        clearTimeout(typeAheadRef.current.timeout);
      }

      // Append character to query
      typeAheadRef.current.query += char;

      // Find matching node
      const matchIndex = findFirstMatchingNode(typeAheadRef.current.query);
      if (matchIndex >= 0) {
        focusNodeAtIndex(matchIndex);
      }

      // Clear query after 500ms of inactivity
      typeAheadRef.current.timeout = setTimeout(() => {
        typeAheadRef.current.query = '';
      }, 500);
    },
    [findFirstMatchingNode, focusNodeAtIndex],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      const currentIndex = focusedId ? getNodeIndex(focusedId) : -1;
      const currentNode = focusedId ? getNodeById(focusedId) : null;

      switch (event.key) {
        case 'ArrowDown': {
          event.preventDefault();
          event.stopPropagation(); // Prevent any parent scroll handling
          // Move to next visible node
          if (currentIndex < flatNodes.length - 1) {
            focusNodeAtIndex(currentIndex + 1);
          }
          break;
        }

        case 'ArrowUp': {
          event.preventDefault();
          event.stopPropagation(); // Prevent any parent scroll handling
          // Move to previous visible node
          if (currentIndex > 0) {
            focusNodeAtIndex(currentIndex - 1);
          }
          break;
        }

        case 'ArrowRight': {
          event.preventDefault();
          if (currentNode) {
            if (currentNode.hasChildren && !currentNode.isExpanded) {
              // Expand if collapsed
              expand(currentNode.id);
            } else if (currentNode.hasChildren && currentNode.isExpanded) {
              // Move to first child if expanded
              const nextIndex = currentIndex + 1;
              if (
                nextIndex < flatNodes.length &&
                flatNodes[nextIndex].depth > currentNode.depth
              ) {
                focusNodeAtIndex(nextIndex);
              }
            }
          }
          break;
        }

        case 'ArrowLeft': {
          event.preventDefault();
          if (currentNode) {
            if (currentNode.hasChildren && currentNode.isExpanded) {
              // Collapse if expanded
              collapse(currentNode.id);
            } else if (currentNode.parentId) {
              // Move to parent if collapsed or no children
              const parentIndex = getNodeIndex(currentNode.parentId);
              if (parentIndex >= 0) {
                focusNodeAtIndex(parentIndex);
              }
            }
          }
          break;
        }

        case 'Enter':
        case ' ': {
          event.preventDefault();
          selectFocusedNode();
          break;
        }

        case 'Home': {
          event.preventDefault();
          event.stopPropagation(); // Prevent any parent scroll handling
          // Move to first node
          if (flatNodes.length > 0) {
            focusNodeAtIndex(0);
          }
          break;
        }

        case 'End': {
          event.preventDefault();
          event.stopPropagation(); // Prevent any parent scroll handling
          // Move to last visible node
          if (flatNodes.length > 0) {
            focusNodeAtIndex(flatNodes.length - 1);
          }
          break;
        }

        case '*': {
          event.preventDefault();
          // Expand all siblings at current level
          if (currentNode?.parentId) {
            // Find all siblings (nodes with same parent and depth)
            for (const node of flatNodes) {
              if (
                node.parentId === currentNode.parentId &&
                node.hasChildren &&
                !node.isExpanded
              ) {
                expand(node.id);
              }
            }
          } else if (currentNode && currentNode.depth === 0) {
            // Root level - expand all root nodes
            for (const node of flatNodes) {
              if (node.depth === 0 && node.hasChildren && !node.isExpanded) {
                expand(node.id);
              }
            }
          }
          break;
        }

        default: {
          // Type-ahead search for printable characters
          if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
            handleTypeAhead(event.key);
          }
          break;
        }
      }
    },
    [
      focusedId,
      getNodeIndex,
      getNodeById,
      flatNodes,
      focusNodeAtIndex,
      expand,
      collapse,
      selectFocusedNode,
      handleTypeAhead,
    ],
  );

  return { handleKeyDown };
}
