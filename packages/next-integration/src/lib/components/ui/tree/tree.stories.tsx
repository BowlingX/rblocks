import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { File06 } from '@untitledui/icons/File06';
import { Folder } from '@untitledui/icons/Folder';
import { useCallback, useMemo, useState } from 'react';
import { expect, within } from 'storybook/test';
import * as Y from 'yjs';
import {
  createPageDocument,
  type NodeData,
  type PageDocument,
} from '@/lib/cms/document';
import { defineComponent, field } from '@/lib/schema/cms';
import { Tree } from './tree';
import type { TreeDropEvent } from './tree-context';

// Simple schema for tree stories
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

const storyRegistry = {
  folder: folderSchema,
  file: fileSchema,
} as const;

type StoryRegistry = typeof storyRegistry;

/**
 * Create a mock document with a hierarchical file structure.
 */
function createFileTreeDoc(): PageDocument<StoryRegistry> {
  const ydoc = new Y.Doc();
  const doc = createPageDocument({ ydoc, registry: storyRegistry });

  ydoc.transact(() => {
    // Add folders and files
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

    // Root level files
    doc.addNode('root', 'file', { name: 'package', extension: 'json' });
    doc.addNode('root', 'file', { name: 'README', extension: 'md' });
    doc.addNode('root', 'file', { name: 'tsconfig', extension: 'json' });
  });

  return doc;
}

/**
 * Result from creating a large tree, including a deep node for testing.
 */
interface LargeTreeResult {
  doc: PageDocument<StoryRegistry>;
  /** A node ID further down in the tree for testing scroll-to-selected */
  deepNodeId: string;
  /** Ancestor IDs that need to be expanded to see the deep node */
  deepNodeAncestors: string[];
}

/**
 * Create a large tree for virtualization testing.
 * Returns a node that's further down in the flat list for testing scroll-to-selected.
 */
function createLargeTreeDoc(nodeCount: number): LargeTreeResult {
  const ydoc = new Y.Doc();
  const doc = createPageDocument({ ydoc, registry: storyRegistry });

  let deepNodeId = '';
  const deepNodeAncestors: string[] = [];

  ydoc.transact(() => {
    // First, add many root-level items so our target is further down
    for (let i = 0; i < 50; i++) {
      const folderId = doc.addNode('root', 'folder', {
        name: `Top Folder ${i + 1}`,
      });
      // Add some children to each folder
      for (let j = 0; j < 3; j++) {
        doc.addNode(folderId, 'file', {
          name: `File ${i}-${j}`,
          extension: 'ts',
        });
      }
    }

    // Now create a folder chain that will be expanded, placing our target further down
    const targetParentId = doc.addNode('root', 'folder', {
      name: 'Target Parent Folder',
    });
    deepNodeAncestors.push(targetParentId);

    // Add the target file - this should be around index 250+ when parent is expanded
    deepNodeId = doc.addNode(targetParentId, 'file', {
      name: 'TARGET FILE - Should scroll here',
      extension: 'tsx',
    });

    // Add more items after the target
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

  return { doc, deepNodeId, deepNodeAncestors };
}

function getNodeLabel(node: NodeData): string {
  if (node.type === '$slot') return '';
  const name = node.props?.name as string;
  if (node.type === 'file') {
    const ext = node.props?.extension as string;
    return ext ? `${name}.${ext}` : name;
  }
  return name || node.type;
}

function getNodeIcon(node: NodeData) {
  if (node.type === 'folder') {
    return <Folder />;
  }
  return <File06 />;
}

/**
 * Virtualized tree component for displaying hierarchical data.
 * Integrates with Yjs CRDT for real-time collaboration,
 * supports drag-and-drop reordering, filtering, and full keyboard navigation.
 */
const meta: Meta<typeof Tree> = {
  title: 'UI/Tree',
  component: Tree,
  parameters: {
    layout: 'padded',
  },
};

export default meta;
type Story = StoryObj<typeof Tree>;

/**
 * Basic tree with expand/collapse functionality.
 */
export const Default: Story = {
  render: function DefaultStory() {
    const doc = useMemo(() => createFileTreeDoc(), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    return (
      <div style={{ height: 400, width: 300 }}>
        <Tree
          doc={doc}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          selectedId={selectedId}
          onSelectChange={setSelectedId}
          defaultExpandedIds={[]}
        />
      </div>
    );
  },
};

/**
 * Tree with search/filter functionality enabled.
 */
export const WithSearch: Story = {
  render: function WithSearchStory() {
    const doc = useMemo(() => createFileTreeDoc(), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    return (
      <div style={{ height: 400, width: 300 }}>
        <Tree
          doc={doc}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          selectedId={selectedId}
          onSelectChange={setSelectedId}
          showSearch
          defaultExpandedIds={[]}
        />
      </div>
    );
  },
};

/**
 * Tree with controlled selection from outside.
 */
export const WithSelection: Story = {
  render: function WithSelectionStory() {
    const doc = useMemo(() => createFileTreeDoc(), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    const handleSelectChange = useCallback((id: string | null) => {
      setSelectedId(id);
      console.log('Selected:', id);
    }, []);

    return (
      <div style={{ height: 400, width: 300 }}>
        <div style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
          Selected: {selectedId || 'none'}
        </div>
        <Tree
          doc={doc}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          selectedId={selectedId}
          onSelectChange={handleSelectChange}
          defaultExpandedIds={[]}
        />
      </div>
    );
  },
};

/**
 * Tree with drag and drop reordering enabled.
 */
export const DragAndDrop: Story = {
  render: function DragAndDropStory() {
    const doc = useMemo(() => createFileTreeDoc(), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    const handleDrop = useCallback(
      (event: TreeDropEvent) => {
        console.log('Drop event:', event);
        const { draggedId, targetId, position } = event;

        if (position === 'inside') {
          // Move into target as child
          doc.moveNode(draggedId, targetId);
        } else {
          // Move before/after target (same parent)
          const targetParent = doc.tree.getNodeParentFromKey(targetId);
          if (!targetParent) return;

          doc.moveNode(draggedId, targetParent);

          // Reorder within parent
          const siblings = doc.getChildren(targetParent);
          const targetIndex = siblings.indexOf(targetId);
          const newIndex =
            position === 'before' ? targetIndex : targetIndex + 1;
          doc.moveNode(draggedId, targetParent, newIndex);
        }
      },
      [doc],
    );

    return (
      <div style={{ height: 400, width: 300 }}>
        <Tree
          doc={doc}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          selectedId={selectedId}
          onSelectChange={setSelectedId}
          enableDragDrop
          onDrop={handleDrop}
          defaultExpandedIds={[]}
        />
      </div>
    );
  },
};

/**
 * Large tree with 1000+ nodes for virtualization testing.
 * Notice how scrolling remains smooth due to virtualization.
 */
export const LargeTree: Story = {
  render: function LargeTreeStory() {
    const { doc } = useMemo(() => createLargeTreeDoc(1000), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    return (
      <div style={{ height: 600, width: 400 }}>
        <Tree
          doc={doc}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          selectedId={selectedId}
          onSelectChange={setSelectedId}
          showSearch
          defaultExpandedIds={[]}
        />
      </div>
    );
  },
};

/**
 * Large tree with a pre-selected node further down.
 * Tests that the tree properly scrolls to the selected node on mount.
 */
export const LargeTreeWithDeepSelection: Story = {
  render: function LargeTreeWithDeepSelectionStory() {
    const { doc, deepNodeId, deepNodeAncestors } = useMemo(
      () => createLargeTreeDoc(1000),
      [],
    );
    const [selectedId, setSelectedId] = useState<string | null>(deepNodeId);

    return (
      <div
        style={{
          height: 600,
          width: 400,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            fontSize: 12,
            padding: 12,
            backgroundColor: '#f5f5f5',
            borderRadius: 4,
            marginBottom: 16,
            flexShrink: 0,
          }}
        >
          <strong>Scroll-to-selection test:</strong>
          <p style={{ margin: '8px 0 0' }}>
            The tree should automatically scroll to the pre-selected "Deep
            Target File.tsx" node on mount.
          </p>
        </div>
        <div style={{ flex: 1, minHeight: 0 }}>
          <Tree
            doc={doc}
            getNodeLabel={getNodeLabel}
            getNodeIcon={getNodeIcon}
            selectedId={selectedId}
            onSelectChange={setSelectedId}
            showSearch
            defaultExpandedIds={deepNodeAncestors}
          />
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Wait for the tree to render and scroll
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Find the selected item by data-selected attribute
    const selectedItem = canvasElement.querySelector('[data-selected]');
    expect(selectedItem).toBeTruthy();

    // Verify the selected item contains our target file name
    expect(selectedItem?.textContent).toContain('TARGET FILE');

    // Verify the selected item is visible in the viewport
    const tree = canvas.getByRole('tree');
    const treeRect = tree.getBoundingClientRect();
    if (!selectedItem) throw new Error('Selected item not found');
    const itemRect = selectedItem.getBoundingClientRect();

    // Check that the item is within the visible area of the tree
    expect(itemRect.top).toBeGreaterThanOrEqual(treeRect.top);
    expect(itemRect.bottom).toBeLessThanOrEqual(treeRect.bottom);

    // Check that the item is roughly centered (within middle 60% of viewport)
    const treeCenter = treeRect.top + treeRect.height / 2;
    const itemCenter = itemRect.top + itemRect.height / 2;
    const tolerance = treeRect.height * 0.3; // 30% tolerance from center
    expect(Math.abs(itemCenter - treeCenter)).toBeLessThan(tolerance);
  },
};

/**
 * Keyboard navigation demo.
 * Use arrow keys to navigate, Enter/Space to select, * to expand siblings.
 */
export const KeyboardNavigation: Story = {
  render: function KeyboardNavigationStory() {
    const doc = useMemo(() => createFileTreeDoc(), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    return (
      <div style={{ height: 400, width: 300 }}>
        <div
          style={{
            fontSize: 12,
            padding: 12,
            backgroundColor: '#f5f5f5',
            borderRadius: 4,
            marginBottom: 8,
          }}
        >
          <strong>Keyboard shortcuts:</strong>
          <ul style={{ margin: '8px 0 0', paddingLeft: 20 }}>
            <li>↑/↓ - Navigate up/down</li>
            <li>←/→ - Collapse/expand or navigate to parent/child</li>
            <li>Enter/Space - Select focused item</li>
            <li>Home/End - Jump to first/last item</li>
            <li>* - Expand all siblings</li>
            <li>Type to search</li>
          </ul>
        </div>
        <Tree
          doc={doc}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          selectedId={selectedId}
          onSelectChange={setSelectedId}
          defaultExpandedIds={[]}
        />
      </div>
    );
  },
};

/**
 * Accessibility testing story.
 * This tree has proper ARIA attributes for screen readers.
 */
export const Accessibility: Story = {
  render: function AccessibilityStory() {
    const doc = useMemo(() => createFileTreeDoc(), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    return (
      <div style={{ height: 400, width: 300 }}>
        <div
          style={{
            fontSize: 12,
            padding: 12,
            backgroundColor: '#f5f5f5',
            borderRadius: 4,
            marginBottom: 8,
          }}
        >
          <strong>ARIA attributes:</strong>
          <ul style={{ margin: '8px 0 0', paddingLeft: 20 }}>
            <li>role="tree" on container</li>
            <li>role="treeitem" on each item</li>
            <li>aria-expanded on expandable items</li>
            <li>aria-selected on selected item</li>
            <li>aria-level for depth</li>
            <li>aria-setsize/aria-posinset for position</li>
          </ul>
        </div>
        <Tree
          doc={doc}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          selectedId={selectedId}
          onSelectChange={setSelectedId}
          defaultExpandedIds={[]}
        />
      </div>
    );
  },
};

/**
 * Read-only tree (no selection change, no drag and drop).
 */
export const ReadOnly: Story = {
  render: function ReadOnlyStory() {
    const doc = useMemo(() => createFileTreeDoc(), []);

    return (
      <div style={{ height: 400, width: 300 }}>
        <Tree
          doc={doc}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          readOnly
          defaultExpandedIds={[]}
        />
      </div>
    );
  },
};

/**
 * Tree with all nodes expanded by default.
 */
export const ExpandedByDefault: Story = {
  render: function ExpandedByDefaultStory() {
    const doc = useMemo(() => createFileTreeDoc(), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    // Get all folder IDs from the document
    const allFolderIds = useMemo(() => {
      const ids: string[] = [];
      function collectFolders(parentId: string) {
        const children = doc.getChildren(parentId);
        for (const childId of children) {
          const node = doc.getNode(childId);
          if (node?.type === 'folder') {
            ids.push(childId);
            collectFolders(childId);
          }
        }
      }
      collectFolders('root');
      return ids;
    }, [doc]);

    return (
      <div style={{ height: 400, width: 300 }}>
        <Tree
          doc={doc}
          getNodeLabel={getNodeLabel}
          getNodeIcon={getNodeIcon}
          selectedId={selectedId}
          onSelectChange={setSelectedId}
          defaultExpandedIds={allFolderIds}
        />
      </div>
    );
  },
};
