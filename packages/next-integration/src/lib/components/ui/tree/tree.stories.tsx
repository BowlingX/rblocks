import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { File06 } from '@untitledui/icons/File06';
import { Folder } from '@untitledui/icons/Folder';
import { useCallback, useMemo, useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import type { PageDocumentTreeNode } from '@/lib/components/ui/tree/adapters';
import { Button } from '../button/button';
import {
  createStaticDataSource,
  type StaticDataSourceNode,
  type StaticTreeNode,
} from './adapters/static-data-source';
import { type NodePosition, Tree } from './tree';
import {
  createFileTree,
  createLargeTreeDoc,
  findHiddenNodeId,
  getNodeIconFromTreeNode,
  getNodeLabelFromTreeNode,
} from './tree.story-fixtures';
import type { TreeDropEvent } from './tree-context';

/**
 * Virtualized tree component for displaying hierarchical data.
 * Supports any data source through the TreeDataSource interface,
 * including Yjs-backed documents and plain JavaScript trees.
 * Features drag-and-drop reordering, filtering, and full keyboard navigation.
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
    const { dataSource } = useMemo(() => createFileTree(), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    return (
      <div style={{ height: 400, width: 300 }}>
        <Tree
          dataSource={dataSource}
          getNodeLabel={getNodeLabelFromTreeNode}
          getNodeIcon={getNodeIconFromTreeNode}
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
 * Type in the search box to filter nodes by label.
 */
export const WithSearch: Story = {
  render: function WithSearchStory() {
    const { dataSource } = useMemo(() => createFileTree(), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    return (
      <div style={{ height: 400, width: 300 }}>
        <Tree
          dataSource={dataSource}
          getNodeLabel={getNodeLabelFromTreeNode}
          getNodeIcon={getNodeIconFromTreeNode}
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
    const { dataSource } = useMemo(() => createFileTree(), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    return (
      <div style={{ height: 400, width: 300 }}>
        <Tree
          dataSource={dataSource}
          getNodeLabel={getNodeLabelFromTreeNode}
          getNodeIcon={getNodeIconFromTreeNode}
          selectedId={selectedId}
          onSelectChange={setSelectedId}
          defaultExpandedIds={[]}
        />
      </div>
    );
  },
};

/**
 * Tree with drag and drop reordering enabled.
 * Drag nodes to reorder them within the tree structure.
 */
export const DragAndDrop: Story = {
  render: function DragAndDropStory() {
    const { doc, dataSource } = useMemo(() => createFileTree(), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    const handleDrop = useCallback(
      (event: TreeDropEvent) => {
        const { draggedId, targetId, position } = event;

        if (position === 'inside') {
          doc.moveNode(draggedId, targetId);
        } else {
          const targetParent = doc.tree.getNodeParentFromKey(targetId);
          if (!targetParent) return;

          doc.moveNode(draggedId, targetParent);

          const siblings = doc.getChildren(targetParent);
          const targetIndex = siblings.indexOf(targetId);
          const newIndex =
            position === 'before' ? targetIndex : targetIndex + 1;
          doc.moveNode(draggedId, targetParent, newIndex);
        }
      },
      [doc],
    );

    const canDrop = useCallback(
      (node: PageDocumentTreeNode, position: NodePosition) => {
        if (position === 'inside') {
          return node.data.type === 'folder';
        }
        return true;
      },
      [],
    );

    return (
      <div style={{ height: 400, width: 300 }}>
        <Tree
          dataSource={dataSource}
          canDrop={canDrop}
          getNodeLabel={getNodeLabelFromTreeNode}
          getNodeIcon={getNodeIconFromTreeNode}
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
    const { dataSource } = useMemo(() => createLargeTreeDoc(1000), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    return (
      <div style={{ height: 600, width: 400 }}>
        <Tree
          dataSource={dataSource}
          getNodeLabel={getNodeLabelFromTreeNode}
          getNodeIcon={getNodeIconFromTreeNode}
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
 * The tree automatically scrolls to the selected node on mount and
 * centers it in the viewport.
 */
export const LargeTreeWithDeepSelection: Story = {
  render: function LargeTreeWithDeepSelectionStory() {
    const { dataSource, deepNodeId, deepNodeAncestors } = useMemo(
      () => createLargeTreeDoc(1000),
      [],
    );
    const [selectedId, setSelectedId] = useState<string | null>(deepNodeId);

    return (
      <div style={{ height: 600, width: 400 }}>
        <Tree
          dataSource={dataSource}
          getNodeLabel={getNodeLabelFromTreeNode}
          getNodeIcon={getNodeIconFromTreeNode}
          selectedId={selectedId}
          onSelectChange={setSelectedId}
          showSearch
          defaultExpandedIds={deepNodeAncestors}
        />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Wait for tree to render
    const tree = await canvas.findByRole('tree');

    // Find the selected item
    const selectedItem = await canvas.findByRole('treeitem', {
      name: /TARGET FILE/,
    });
    expect(selectedItem).toBeTruthy();
    expect(selectedItem.getAttribute('data-selected')).toBe('true');

    // Verify the selected item is visible in the viewport
    const treeRect = tree.getBoundingClientRect();
    const itemRect = selectedItem.getBoundingClientRect();

    expect(itemRect.top).toBeGreaterThanOrEqual(treeRect.top);
    expect(itemRect.bottom).toBeLessThanOrEqual(treeRect.bottom);

    // Check that the item is roughly centered (within middle 60% of viewport)
    const treeCenter = treeRect.top + treeRect.height / 2;
    const itemCenter = itemRect.top + itemRect.height / 2;
    const tolerance = treeRect.height * 0.3;
    expect(Math.abs(itemCenter - treeCenter)).toBeLessThan(tolerance);
  },
};

/**
 * Keyboard navigation demo.
 *
 * **Shortcuts:**
 * - `↑/↓` - Navigate up/down
 * - `←/→` - Collapse/expand or navigate to parent/child
 * - `Enter/Space` - Select focused item
 * - `Home/End` - Jump to first/last item
 * - `*` - Expand all siblings
 * - Type to search
 */
export const KeyboardNavigation: Story = {
  render: function KeyboardNavigationStory() {
    const { dataSource } = useMemo(() => createFileTree(), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    return (
      <div style={{ height: 400, width: 300 }}>
        <Tree
          dataSource={dataSource}
          getNodeLabel={getNodeLabelFromTreeNode}
          getNodeIcon={getNodeIconFromTreeNode}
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
 *
 * **ARIA attributes:**
 * - `role="tree"` on container
 * - `role="treeitem"` on each item
 * - `aria-expanded` on expandable items
 * - `aria-selected` on selected item
 * - `aria-level` for depth
 * - `aria-setsize/aria-posinset` for position
 */
export const Accessibility: Story = {
  render: function AccessibilityStory() {
    const { dataSource } = useMemo(() => createFileTree(), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    return (
      <div style={{ height: 400, width: 300 }}>
        <Tree
          dataSource={dataSource}
          getNodeLabel={getNodeLabelFromTreeNode}
          getNodeIcon={getNodeIconFromTreeNode}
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
    const { dataSource } = useMemo(() => createFileTree(), []);

    return (
      <div style={{ height: 400, width: 300 }}>
        <Tree
          dataSource={dataSource}
          getNodeLabel={getNodeLabelFromTreeNode}
          getNodeIcon={getNodeIconFromTreeNode}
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
    const { doc, dataSource } = useMemo(() => createFileTree(), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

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
          dataSource={dataSource}
          getNodeLabel={getNodeLabelFromTreeNode}
          getNodeIcon={getNodeIconFromTreeNode}
          selectedId={selectedId}
          onSelectChange={setSelectedId}
          defaultExpandedIds={allFolderIds}
        />
      </div>
    );
  },
};

/**
 * Tests auto-expansion when selecting a hidden node from outside.
 *
 * This simulates clicking on an element in an editor canvas that corresponds
 * to a node deep in a collapsed tree structure. The tree automatically expands
 * ancestor folders to reveal and scroll to the selected node.
 *
 * **Target:** `src/components/Button.tsx`
 */
export const AutoExpandOnSelection: Story = {
  render: function AutoExpandOnSelectionStory() {
    const { doc, dataSource } = useMemo(() => createFileTree(), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    // Find a deeply nested node ID (a file inside components folder)
    const hiddenNodeId = useMemo(() => findHiddenNodeId(doc), [doc]);

    const handleSelectHiddenNode = useCallback(() => {
      if (hiddenNodeId) {
        setSelectedId(hiddenNodeId);
      }
    }, [hiddenNodeId]);

    const handleClearSelection = useCallback(() => {
      setSelectedId(null);
    }, []);

    return (
      <div
        style={{
          height: 500,
          width: 350,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', gap: 8 }}>
          <Button
            variant="primary"
            data-testid="select-hidden-node"
            onClick={handleSelectHiddenNode}
          >
            Select Hidden Node
          </Button>
          <Button
            variant="secondary"
            data-testid="clear-selection"
            onClick={handleClearSelection}
          >
            Clear Selection
          </Button>
        </div>

        <div style={{ flex: 1, minHeight: 0 }}>
          <Tree
            dataSource={dataSource}
            getNodeLabel={getNodeLabelFromTreeNode}
            getNodeIcon={getNodeIconFromTreeNode}
            selectedId={selectedId}
            onSelectChange={setSelectedId}
            defaultExpandedIds={[]}
          />
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Wait for tree to be rendered
    const tree = await canvas.findByRole('tree');

    // Initial state: verify the hidden node is NOT visible
    const initialItems = canvasElement.querySelectorAll('[role="treeitem"]');
    const initialLabels = Array.from(initialItems).map(
      (item) => item.textContent,
    );

    // Button.tsx should NOT be visible initially
    expect(initialLabels.some((label) => label?.includes('Button.tsx'))).toBe(
      false,
    );

    // Verify 'src' folder is visible but collapsed
    const srcFolder = Array.from(initialItems).find((item) =>
      item.textContent?.includes('src'),
    );
    expect(srcFolder).toBeTruthy();
    expect(srcFolder?.getAttribute('aria-expanded')).toBe('false');

    // Click the button to select the hidden node
    const selectButton = canvas.getByTestId('select-hidden-node');
    await userEvent.click(selectButton);

    // Wait for the Button.tsx item to appear and be selected
    const selectedItem = await canvas.findByRole('treeitem', {
      name: /Button\.tsx/,
    });
    expect(selectedItem).toBeTruthy();
    expect(selectedItem.getAttribute('data-selected')).toBe('true');

    // Verify the ancestors are now expanded
    const srcFolderAfter = await canvas.findByRole('treeitem', {
      name: /^src$/,
    });
    const componentsFolderAfter = await canvas.findByRole('treeitem', {
      name: /components/,
    });

    expect(srcFolderAfter.getAttribute('aria-expanded')).toBe('true');
    expect(componentsFolderAfter.getAttribute('aria-expanded')).toBe('true');

    // Verify the selected item is visible in the viewport
    const treeRect = tree.getBoundingClientRect();
    const itemRect = selectedItem.getBoundingClientRect();

    expect(itemRect.top).toBeGreaterThanOrEqual(treeRect.top);
    expect(itemRect.bottom).toBeLessThanOrEqual(treeRect.bottom);
  },
};

/**
 * Tests that tree items re-render when node data changes.
 * This verifies the useTreeNodeData hook and subscribeToNode integration.
 */
export const NodeDataReactivity: Story = {
  render: function NodeDataReactivityStory() {
    const { doc, dataSource } = useMemo(() => createFileTree(), []);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [updateCount, setUpdateCount] = useState(0);

    // Get the first file node ID for testing
    const testNodeId = useMemo(() => {
      const rootChildren = doc.getChildren('root');
      for (const childId of rootChildren) {
        const node = doc.getNode(childId);
        if (node?.type === 'file') {
          return childId;
        }
      }
      // Fallback to first child
      return rootChildren[0];
    }, [doc]);

    const handleUpdateNode = useCallback(() => {
      if (testNodeId) {
        const count = updateCount + 1;
        doc.updateNode(testNodeId, { name: `Updated File ${count}` });
        setUpdateCount(count);
      }
    }, [doc, testNodeId, updateCount]);

    return (
      <div
        style={{
          height: 400,
          width: 350,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <Button
          variant="primary"
          data-testid="update-node-btn"
          onClick={handleUpdateNode}
        >
          Update First File Name
        </Button>

        <div style={{ flex: 1, minHeight: 0 }}>
          <Tree
            dataSource={dataSource}
            getNodeLabel={getNodeLabelFromTreeNode}
            getNodeIcon={getNodeIconFromTreeNode}
            selectedId={selectedId}
            onSelectChange={setSelectedId}
          />
        </div>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Wait for tree to be rendered
    await canvas.findByRole('tree');

    // Find the initial file (should be something like "package.json" or similar)
    const initialItems = canvasElement.querySelectorAll('[role="treeitem"]');
    expect(initialItems.length).toBeGreaterThan(0);

    // Click the update button
    const updateButton = canvas.getByTestId('update-node-btn');
    await userEvent.click(updateButton);

    // Verify the node label has been updated
    const updatedItem = await canvas.findByRole('treeitem', {
      name: /Updated File 1/,
    });
    expect(updatedItem).toBeTruthy();

    // Click again to verify multiple updates work
    await userEvent.click(updateButton);

    const updatedItem2 = await canvas.findByRole('treeitem', {
      name: /Updated File 2/,
    });
    expect(updatedItem2).toBeTruthy();

    // Verify the old label is gone
    const oldItem = canvasElement.querySelector(
      '[role="treeitem"][aria-label*="Updated File 1"]',
    );
    expect(oldItem).toBeNull();
  },
};

/**
 * Tree using plain JavaScript data without Yjs/CRDT.
 * Demonstrates the decoupled data source pattern.
 */
export const StaticTree: Story = {
  render: function StaticTreeStory() {
    const staticNodes: StaticTreeNode[] = useMemo(
      () => [
        {
          id: 'docs',
          label: 'Documents',
          icon: <Folder />,
          children: [
            { id: 'report', label: 'Report.pdf', icon: <File06 /> },
            { id: 'notes', label: 'Notes.txt', icon: <File06 /> },
            { id: 'presentation', label: 'Slides.pptx', icon: <File06 /> },
          ],
        },
        {
          id: 'images',
          label: 'Images',
          icon: <Folder />,
          children: [
            { id: 'photo1', label: 'Photo1.jpg', icon: <File06 /> },
            { id: 'photo2', label: 'Photo2.png', icon: <File06 /> },
            {
              id: 'screenshots',
              label: 'Screenshots',
              icon: <Folder />,
              children: [
                { id: 'screen1', label: 'Screen1.png', icon: <File06 /> },
                { id: 'screen2', label: 'Screen2.png', icon: <File06 /> },
              ],
            },
          ],
        },
        { id: 'readme', label: 'README.md', icon: <File06 /> },
        { id: 'license', label: 'LICENSE', icon: <File06 /> },
      ],
      [],
    );

    const dataSource = useMemo(
      () => createStaticDataSource(staticNodes),
      [staticNodes],
    );

    const [selectedId, setSelectedId] = useState<string | null>(null);

    const getNodeLabel = useCallback(
      (node: StaticDataSourceNode) => node.label,
      [],
    );

    const getNodeIcon = useCallback(
      (node: StaticDataSourceNode) => node.icon,
      [],
    );

    return (
      <div style={{ height: 400, width: 300 }}>
        <Tree
          dataSource={dataSource}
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
