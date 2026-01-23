import { File06 } from '@untitledui/icons/File06';
import { Folder } from '@untitledui/icons/Folder';
import * as Y from 'yjs';
import {
  createPageDocument,
  type NodeData,
  type PageDocument,
} from '@/lib/cms/document';
import { defineComponent, field } from '@/lib/schema/cms';
import {
  createPageDocumentDataSource,
  type PageDocumentTreeNode,
} from './adapters/page-document-adapter';
import type { TreeDataSource } from './tree-data-source';

// =============================================================================
// Schema definitions
// =============================================================================

const folderSchema = defineComponent({
  type: 'folder',
  props: field.object({
    name: field.string({ label: 'Name' }),
  }),
});

const fileSchema = defineComponent({
  type: 'file',
  props: field.object({
    name: field.string({ label: 'Name' }),
    extension: field.string({ label: 'Extension' }),
  }),
});

export const storyRegistry = {
  folder: folderSchema,
  file: fileSchema,
} as const;

export type StoryRegistry = typeof storyRegistry;

// =============================================================================
// Document factories
// =============================================================================

export interface FileTreeResult {
  doc: PageDocument<StoryRegistry>;
  dataSource: TreeDataSource<PageDocumentTreeNode>;
}

/**
 * Create a mock document with a hierarchical file structure.
 */
export function createFileTreeDoc(): PageDocument<StoryRegistry> {
  const ydoc = new Y.Doc();
  const doc = createPageDocument({ ydoc, registry: storyRegistry });

  ydoc.transact(() => {
    const srcId = doc.addNode('root', 'folder', { name: 'src' });
    const componentsId = doc.addNode(srcId, 'folder', { name: 'components' });
    doc.addNode(componentsId, 'file', { name: 'Button', extension: 'tsx' });
    doc.addNode(componentsId, 'file', { name: 'Input', extension: 'tsx' });
    doc.addNode(componentsId, 'file', { name: 'Modal', extension: 'tsx' });

    const utilsId = doc.addNode(srcId, 'folder', { name: 'utils' });
    doc.addNode(utilsId, 'file', { name: 'helpers', extension: 'ts' });
    doc.addNode(utilsId, 'file', { name: 'constants', extension: 'ts' });

    const hooksId = doc.addNode(srcId, 'folder', { name: 'hooks' });
    doc.addNode(hooksId, 'file', { name: 'useAuth', extension: 'ts' });
    doc.addNode(hooksId, 'file', { name: 'useTheme', extension: 'ts' });

    doc.addNode(srcId, 'file', { name: 'index', extension: 'ts' });
    doc.addNode(srcId, 'file', { name: 'App', extension: 'tsx' });

    doc.addNode('root', 'file', { name: 'package', extension: 'json' });
    doc.addNode('root', 'file', { name: 'README', extension: 'md' });
    doc.addNode('root', 'file', { name: 'tsconfig', extension: 'json' });
  });

  return doc;
}

/**
 * Create a file tree with both doc and dataSource for stories.
 */
export function createFileTree(): FileTreeResult {
  const doc = createFileTreeDoc();
  const dataSource = createPageDocumentDataSource(doc);
  return { doc, dataSource };
}

export interface LargeTreeResult {
  doc: PageDocument<StoryRegistry>;
  dataSource: TreeDataSource<PageDocumentTreeNode>;
  deepNodeId: string;
  deepNodeAncestors: string[];
}

/**
 * Create a large tree for virtualization testing.
 */
export function createLargeTreeDoc(nodeCount: number): LargeTreeResult {
  const ydoc = new Y.Doc();
  const doc = createPageDocument({ ydoc, registry: storyRegistry });

  let deepNodeId = '';
  const deepNodeAncestors: string[] = [];

  ydoc.transact(() => {
    for (let i = 0; i < 50; i++) {
      const folderId = doc.addNode('root', 'folder', {
        name: `Top Folder ${i + 1}`,
      });
      for (let j = 0; j < 3; j++) {
        doc.addNode(folderId, 'file', {
          name: `File ${i}-${j}`,
          extension: 'ts',
        });
      }
    }

    const targetParentId = doc.addNode('root', 'folder', {
      name: 'Target Parent Folder',
    });
    deepNodeAncestors.push(targetParentId);

    deepNodeId = doc.addNode(targetParentId, 'file', {
      name: 'TARGET FILE - Should scroll here',
      extension: 'tsx',
    });

    const folderIds: string[] = ['root', targetParentId];

    for (let i = 0; i < nodeCount - 203; i++) {
      const isFolder = i % 5 === 0;
      const parentIndex = i % folderIds.length;
      const parentId = folderIds[parentIndex];

      if (isFolder) {
        const folderId = doc.addNode(parentId, 'folder', {
          name: `Folder ${i}`,
        });
        folderIds.push(folderId);
      } else {
        doc.addNode(parentId, 'file', {
          name: `File ${i}`,
          extension: ['ts', 'tsx', 'js', 'jsx', 'json', 'md'][i % 6],
        });
      }
    }
  });

  const dataSource = createPageDocumentDataSource(doc);

  return { doc, dataSource, deepNodeId, deepNodeAncestors };
}

// =============================================================================
// Node accessors
// =============================================================================

/**
 * Find a deeply nested node ID (first file inside components folder).
 * Returns null if not found.
 */
export function findHiddenNodeId(
  doc: PageDocument<StoryRegistry>,
): string | null {
  const srcChildren = doc.getChildren('root');
  for (const srcId of srcChildren) {
    const srcNode = doc.getNode(srcId);
    if (srcNode?.props?.name === 'src') {
      const srcSubChildren = doc.getChildren(srcId);
      for (const compId of srcSubChildren) {
        const compNode = doc.getNode(compId);
        if (compNode?.props?.name === 'components') {
          const files = doc.getChildren(compId);
          return files[0] ?? null;
        }
      }
    }
  }
  return null;
}

/**
 * Get label from raw NodeData (for direct PageDocument usage).
 */
export function getNodeLabel(node: NodeData): string {
  if (node.type === '$slot') return '';
  const name = node.props?.name as string;
  if (node.type === 'file') {
    const ext = node.props?.extension as string;
    return ext ? `${name}.${ext}` : name;
  }
  return name || node.type;
}

/**
 * Get label from PageDocumentTreeNode (for use with dataSource).
 */
export function getNodeLabelFromTreeNode(node: PageDocumentTreeNode): string {
  return getNodeLabel(node.data);
}

/**
 * Get icon from raw NodeData.
 */
export function getNodeIcon(node: NodeData) {
  if (node.type === 'folder') {
    return <Folder />;
  }
  return <File06 />;
}

/**
 * Get icon from PageDocumentTreeNode (for use with dataSource).
 */
export function getNodeIconFromTreeNode(node: PageDocumentTreeNode) {
  return getNodeIcon(node.data);
}
