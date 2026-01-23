import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import type { TreeDataSource, TreeNode } from './tree-data-source';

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
 * Hook that flattens a tree for virtualized rendering.
 * Handles expansion state, filtering, and depth tracking.
 */
export function useFlatTree<TNode extends TreeNode>(
  dataSource: TreeDataSource<TNode>,
  options: UseFlatTreeOptions,
): UseFlatTreeResult {
  const { expandedIds, filterText, rootId = 'root', getNodeLabel } = options;

  // Track tree version for synchronization
  const versionRef = useRef(0);

  const subscribe = useCallback(
    (callback: () => void) => {
      if (!dataSource.subscribe) {
        // No subscription support - return no-op
        return () => {};
      }
      const wrappedCallback = () => {
        versionRef.current++;
        callback();
      };
      return dataSource.subscribe(wrappedCallback);
    },
    [dataSource],
  );

  // Get current version - this triggers re-render on tree changes
  const treeVersion = useSyncExternalStore(
    subscribe,
    () => versionRef.current,
    () => versionRef.current,
  );

  // Build flat tree - recomputes when tree version, expandedIds, or filterText changes
  const result = useMemo(() => {
    // treeVersion is included to ensure recomputation on tree changes
    void treeVersion;

    return buildFlatTree(
      dataSource,
      expandedIds,
      filterText,
      rootId,
      getNodeLabel,
    );
  }, [dataSource, expandedIds, filterText, rootId, getNodeLabel, treeVersion]);

  const getAncestorIds = useCallback(
    (nodeId: string): string[] => {
      const ancestors: string[] = [];
      let current = dataSource.getParent(nodeId);

      while (current && current !== rootId) {
        ancestors.push(current);
        current = dataSource.getParent(current);
      }

      return ancestors.reverse();
    },
    [dataSource, rootId],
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
export function buildFlatTree<TNode extends TreeNode>(
  dataSource: TreeDataSource<TNode>,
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
    const allNodeIds = collectAllNodeIds(dataSource, rootId);
    for (const nodeId of allNodeIds) {
      const label = getNodeLabel(nodeId).toLowerCase();
      if (label.includes(normalizedFilter)) {
        matchingNodes.add(nodeId);
        // Mark all ancestors as having matching descendants
        let parent = dataSource.getParent(nodeId);
        while (parent && parent !== rootId) {
          nodesWithMatchingDescendants.add(parent);
          filterExpandedIds.add(parent);
          parent = dataSource.getParent(parent);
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
    const children = dataSource.getChildren(nodeId);
    const hasChildren = children.length > 0;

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
              matchingNodes.has(childId) ||
              nodesWithMatchingDescendants.has(childId),
          )
        : children;

      visibleChildren.forEach((childId, idx) => {
        traverse(childId, depth + 1, nodeId, idx, visibleChildren.length);
      });
    }
  }

  // Start from root's children
  const rootChildren = dataSource.getChildren(rootId);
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
function collectAllNodeIds<TNode extends TreeNode>(
  dataSource: TreeDataSource<TNode>,
  rootId: string,
): string[] {
  const result: string[] = [];

  function traverse(nodeId: string) {
    result.push(nodeId);
    const children = dataSource.getChildren(nodeId);
    for (const childId of children) {
      traverse(childId);
    }
  }

  const rootChildren = dataSource.getChildren(rootId);
  for (const childId of rootChildren) {
    traverse(childId);
  }

  return result;
}
