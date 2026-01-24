import type { ReactNode } from 'react';
import type { TreeDataSource, TreeNode } from '../tree-data-source';

/**
 * Static tree node definition for plain JavaScript tree structures.
 * Use this when creating trees without Yjs/CRDT backing.
 */
export interface StaticTreeNode {
  /** Unique node identifier */
  id: string;
  /** Display label for the node */
  label: string;
  /** Optional icon to display */
  icon?: ReactNode;
  /** Child nodes */
  children?: StaticTreeNode[];
  /** Additional custom data */
  [key: string]: unknown;
}

/**
 * Extended TreeNode for static data sources.
 */
export interface StaticDataSourceNode extends TreeNode {
  /** Display label */
  label: string;
  /** Optional icon */
  icon?: ReactNode;
  /** Original static node data */
  data: StaticTreeNode;
}

interface NodeLookup {
  node: StaticTreeNode;
  parentId: string | null;
  childrenIds: string[];
}

/**
 * Create a TreeDataSource from a plain JavaScript tree structure.
 * This allows using the Tree component without Yjs/CRDT.
 *
 * @param nodes - Array of root-level nodes with nested children
 * @param rootId - The virtual root ID (defaults to 'root')
 * @returns A TreeDataSource for the static tree
 *
 * @example
 * ```typescript
 * const dataSource = createStaticDataSource([
 *   { id: 'docs', label: 'Documents', children: [
 *     { id: 'report', label: 'Report.pdf' },
 *     { id: 'notes', label: 'Notes.txt' },
 *   ]},
 *   { id: 'readme', label: 'README.md' },
 * ]);
 * ```
 */
export function createStaticDataSource(
  nodes: StaticTreeNode[],
  rootId = 'root',
): TreeDataSource<StaticDataSourceNode> {
  // Build lookup maps for efficient access
  const nodeLookup = new Map<string, NodeLookup>();
  const rootChildrenIds: string[] = [];

  function processNode(node: StaticTreeNode, parentId: string | null): void {
    const childrenIds = node.children?.map((child) => child.id) ?? [];

    nodeLookup.set(node.id, {
      node,
      parentId,
      childrenIds,
    });

    if (node.children) {
      for (const child of node.children) {
        processNode(child, node.id);
      }
    }
  }

  // Process all root-level nodes
  for (const node of nodes) {
    rootChildrenIds.push(node.id);
    processNode(node, null);
  }

  return {
    getChildren(parentId: string): string[] {
      if (parentId === rootId) {
        return rootChildrenIds;
      }
      const lookup = nodeLookup.get(parentId);
      return lookup?.childrenIds ?? [];
    },

    getParent(nodeId: string): string | null {
      const lookup = nodeLookup.get(nodeId);
      return lookup?.parentId ?? null;
    },

    getNode(nodeId: string): StaticDataSourceNode | null {
      const lookup = nodeLookup.get(nodeId);
      if (!lookup) return null;

      return {
        id: nodeId,
        parentId: lookup.parentId,
        hasChildren: lookup.childrenIds.length > 0,
        label: lookup.node.label,
        icon: lookup.node.icon,
        data: lookup.node,
      };
    },

    // Static data sources don't need subscriptions since they don't change
    // We still provide the methods to satisfy the interface
    subscribe(_callback: () => void): () => void {
      // No-op for static data
      return () => {};
    },

    subscribeToNode(_nodeId: string, _callback: () => void): () => void {
      // No-op for static data
      return () => {};
    },
  };
}
