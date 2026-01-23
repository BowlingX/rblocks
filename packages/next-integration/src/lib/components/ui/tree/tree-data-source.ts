/**
 * Base interface for tree nodes.
 * All data sources must provide nodes that implement this interface.
 */
export interface TreeNode {
  /** Unique node identifier */
  id: string;
  /** Parent node ID, or null for root-level nodes */
  parentId: string | null;
  /** Whether this node has children */
  hasChildren: boolean;
}

/**
 * Generic data source interface for the Tree component.
 * Allows the Tree to work with any data structure (Yjs, plain JS, etc.)
 *
 * @template TNode - The node type, must extend TreeNode
 */
export interface TreeDataSource<TNode extends TreeNode = TreeNode> {
  /**
   * Get the children IDs of a node.
   * @param parentId - The parent node ID
   * @returns Array of child node IDs in order
   */
  getChildren(parentId: string): string[];

  /**
   * Get the parent ID of a node.
   * @param nodeId - The node ID
   * @returns The parent ID, or null if at root level
   */
  getParent(nodeId: string): string | null;

  /**
   * Get node data by ID.
   * @param nodeId - The node ID
   * @returns The node data, or null if not found
   */
  getNode(nodeId: string): TNode | null;

  /**
   * Subscribe to tree structure changes.
   * Called when nodes are added, removed, or moved.
   * @param callback - Function to call when structure changes
   * @returns Cleanup function to unsubscribe
   */
  subscribe?(callback: () => void): () => void;

  /**
   * Subscribe to changes on a specific node.
   * Called when the node's data changes (not structure).
   * @param nodeId - The node ID to observe
   * @param callback - Function to call when node changes
   * @returns Cleanup function to unsubscribe
   */
  subscribeToNode?(nodeId: string, callback: () => void): () => void;
}
