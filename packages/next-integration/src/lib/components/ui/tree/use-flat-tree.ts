import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import type { PageDocument, SchemaRegistry } from '@/lib/cms/document';

export interface FlatTreeNode {
  /** Unique node ID */
  id: string;
  /** Depth level (0 = root children) */
  depth: number;
  /** Whether this node has children */
  hasChildren: boolean;
  /** Whether this node is expanded */
  isExpanded: boolean;
  /** Parent node ID */
  parentId: string | null;
  /** Whether this node matches the current filter */
  matchesFilter: boolean;
  /** Index in parent's children list */
  index: number;
  /** Total siblings count */
  siblingCount: number;
}

interface UseFlatTreeOptions {
  /** Set of expanded node IDs */
  expandedIds: Set<string>;
  /** Filter text for searching */
  filterText: string;
  /** Root ID to start from (defaults to 'root') */
  rootId?: string;
  /** Function to get node label for filtering */
  getNodeLabel: (nodeId: string) => string;
}

interface UseFlatTreeResult {
  /** Flattened visible nodes */
  nodes: FlatTreeNode[];
  /** Get all ancestor IDs for a node */
  getAncestorIds: (nodeId: string) => string[];
  /** Get node by ID from flat list */
  getNodeById: (nodeId: string) => FlatTreeNode | undefined;
  /** Get index of node in flat list */
  getNodeIndex: (nodeId: string) => number;
  /** IDs of nodes that should be auto-expanded due to filter matches */
  filterExpandedIds: Set<string>;
}

/**
 * Hook that flattens a Yjs tree for virtualized rendering.
 * Handles expansion state, filtering, and depth tracking.
 */
export function useFlatTree<T extends SchemaRegistry>(
  doc: PageDocument<T>,
  options: UseFlatTreeOptions,
): UseFlatTreeResult {
  const { expandedIds, filterText, rootId = 'root', getNodeLabel } = options;

  // Track Yjs tree version for synchronization
  const versionRef = useRef(0);

  const subscribe = useCallback(
    (callback: () => void) => {
      const wrappedCallback = () => {
        versionRef.current++;
        callback();
      };
      doc.tree.observe(wrappedCallback);
      return () => doc.tree.unobserve(wrappedCallback);
    },
    [doc],
  );

  // Get current version - this triggers re-render on Yjs changes
  const treeVersion = useSyncExternalStore(
    subscribe,
    () => versionRef.current,
    () => versionRef.current,
  );

  // Build flat tree - recomputes when tree version, expandedIds, or filterText changes
  const result = useMemo(() => {
    // treeVersion is included to ensure recomputation on Yjs changes
    void treeVersion;

    return buildFlatTree(doc, expandedIds, filterText, rootId, getNodeLabel);
  }, [doc, expandedIds, filterText, rootId, getNodeLabel, treeVersion]);

  const getAncestorIds = useCallback(
    (nodeId: string): string[] => {
      const ancestors: string[] = [];
      let current = doc.tree.getNodeParentFromKey(nodeId);

      while (current && current !== rootId) {
        ancestors.push(current);
        current = doc.tree.getNodeParentFromKey(current);
      }

      return ancestors.reverse();
    },
    [doc, rootId],
  );

  const getNodeById = useCallback(
    (nodeId: string): FlatTreeNode | undefined => {
      const index = result.nodeIndex.get(nodeId);
      return index !== undefined ? result.nodes[index] : undefined;
    },
    [result],
  );

  const getNodeIndex = useCallback(
    (nodeId: string): number => {
      return result.nodeIndex.get(nodeId) ?? -1;
    },
    [result],
  );

  return {
    nodes: result.nodes,
    getAncestorIds,
    getNodeById,
    getNodeIndex,
    filterExpandedIds: result.filterExpandedIds,
  };
}

/**
 * Build the flat tree representation by DFS traversal.
 * Exported for testing.
 */
export function buildFlatTree<T extends SchemaRegistry>(
  doc: PageDocument<T>,
  expandedIds: Set<string>,
  filterText: string,
  rootId: string,
  getNodeLabel: (nodeId: string) => string,
): {
  nodes: FlatTreeNode[];
  nodeIndex: Map<string, number>;
  filterExpandedIds: Set<string>;
} {
  const nodes: FlatTreeNode[] = [];
  const nodeIndex = new Map<string, number>();
  const filterExpandedIds = new Set<string>();
  const normalizedFilter = filterText.toLowerCase().trim();
  const hasFilter = normalizedFilter.length > 0;

  // Pre-compute filter matches and track which nodes need auto-expansion
  const matchingNodes = new Set<string>();
  const nodesWithMatchingDescendants = new Set<string>();

  if (hasFilter) {
    // First pass: find all matching nodes
    const allNodeIds = collectAllNodeIds(doc, rootId);
    for (const nodeId of allNodeIds) {
      const label = getNodeLabel(nodeId).toLowerCase();
      if (label.includes(normalizedFilter)) {
        matchingNodes.add(nodeId);
        // Mark all ancestors as having matching descendants
        let parent = doc.tree.getNodeParentFromKey(nodeId);
        while (parent && parent !== rootId) {
          nodesWithMatchingDescendants.add(parent);
          filterExpandedIds.add(parent);
          parent = doc.tree.getNodeParentFromKey(parent);
        }
      }
    }
  }

  function traverse(
    nodeId: string,
    depth: number,
    parentId: string | null,
    index: number,
    siblingCount: number,
  ) {
    // Skip slot nodes
    if (nodeId.includes(':')) return;

    const children = doc.getChildren(nodeId);
    const hasChildren = children.filter((id) => !id.includes(':')).length > 0;

    // Determine if expanded - either explicitly or forced by filter
    const isExpanded =
      expandedIds.has(nodeId) ||
      (hasFilter && nodesWithMatchingDescendants.has(nodeId));

    const matchesFilter = hasFilter ? matchingNodes.has(nodeId) : true;

    // If filtering and this node doesn't match and has no matching descendants, skip
    if (
      hasFilter &&
      !matchesFilter &&
      !nodesWithMatchingDescendants.has(nodeId)
    ) {
      return;
    }

    const flatNode: FlatTreeNode = {
      id: nodeId,
      depth,
      hasChildren,
      isExpanded,
      parentId,
      matchesFilter,
      index,
      siblingCount,
    };

    nodeIndex.set(nodeId, nodes.length);
    nodes.push(flatNode);

    // Traverse children if expanded
    if (hasChildren && isExpanded) {
      const visibleChildren = hasFilter
        ? children.filter(
            (childId) =>
              !childId.includes(':') &&
              (matchingNodes.has(childId) ||
                nodesWithMatchingDescendants.has(childId)),
          )
        : children.filter((childId) => !childId.includes(':'));

      visibleChildren.forEach((childId, idx) => {
        traverse(childId, depth + 1, nodeId, idx, visibleChildren.length);
      });
    }
  }

  // Start from root's children
  const rootChildren = doc
    .getChildren(rootId)
    .filter((id) => !id.includes(':'));
  const visibleRootChildren = hasFilter
    ? rootChildren.filter(
        (childId) =>
          matchingNodes.has(childId) ||
          nodesWithMatchingDescendants.has(childId),
      )
    : rootChildren;

  visibleRootChildren.forEach((childId, index) => {
    traverse(childId, 0, null, index, visibleRootChildren.length);
  });

  return { nodes, nodeIndex, filterExpandedIds };
}

/**
 * Collect all node IDs in the tree for filtering.
 */
function collectAllNodeIds<T extends SchemaRegistry>(
  doc: PageDocument<T>,
  rootId: string,
): string[] {
  const result: string[] = [];

  function traverse(nodeId: string) {
    // Skip slot nodes
    if (nodeId.includes(':')) return;

    result.push(nodeId);
    const children = doc.getChildren(nodeId);
    for (const childId of children) {
      traverse(childId);
    }
  }

  const rootChildren = doc.getChildren(rootId);
  for (const childId of rootChildren) {
    traverse(childId);
  }

  return result;
}
