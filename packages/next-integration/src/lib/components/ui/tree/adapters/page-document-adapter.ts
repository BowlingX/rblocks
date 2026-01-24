import type {
  NodeData,
  PageDocument,
  SchemaRegistry,
} from '@/lib/cms/document';
import type { TreeDataSource, TreeNode } from '../tree-data-source';

/**
 * Extended TreeNode that includes the underlying PageDocument node data.
 */
export interface PageDocumentTreeNode extends TreeNode {
  /** The underlying node data from PageDocument */
  data: NodeData;
}

/**
 * Create a TreeDataSource adapter for a PageDocument.
 * This bridges the Yjs-based PageDocument to the generic TreeDataSource interface.
 *
 * @param doc - The PageDocument to adapt
 * @returns A TreeDataSource wrapping the PageDocument
 */
export function createPageDocumentDataSource<T extends SchemaRegistry>(
  doc: PageDocument<T>,
): TreeDataSource<PageDocumentTreeNode> {
  return {
    getChildren(parentId: string): string[] {
      return doc.getChildren(parentId);
    },

    getParent(nodeId: string): string | null {
      return doc.tree.getNodeParentFromKey(nodeId);
    },

    getNode(nodeId: string): PageDocumentTreeNode | null {
      const data = doc.getNode(nodeId);
      if (!data) return null;

      const children = doc.getChildren(nodeId);
      const parentId = doc.tree.getNodeParentFromKey(nodeId);

      return {
        id: nodeId,
        parentId,
        hasChildren: children.length > 0,
        data,
      };
    },

    subscribe(callback: () => void): () => void {
      doc.tree.observe(callback);
      return () => doc.tree.unobserve(callback);
    },

    subscribeToNode(nodeId: string, callback: () => void): () => void {
      // Use observeNode to listen for changes to this specific node's data
      doc.tree.observeNode(nodeId, callback);
      return () => doc.tree.unobserveNode(nodeId, callback);
    },
  };
}
