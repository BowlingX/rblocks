import { useCallback, useMemo, useState } from 'react'

import { Ellipsis, File, Folder } from 'lucide-react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import type { PageDocumentTreeNode } from '#ui/tree/adapters'

import preview from '#.storybook/preview'
import { dispatchDragEvent } from '#ui/__fixtures__/drag-events.js'
import { centerOf } from '#ui/__fixtures__/pointer-events.js'
import { Button } from '#ui/button'
import { Checkbox } from '#ui/form/checkbox'
import { Menu } from '#ui/menu'

import type { TreeDropEvent } from './tree-context.js'

import {
  type StaticDataSourceNode,
  type StaticTreeNode,
  createStaticDataSource,
} from './adapters/static-data-source.js'
import { type NodePosition, Tree, type TreeProps } from './tree.js'
import {
  type FileTreeResult,
  createFileTree,
  createLargeTreeDoc,
  findHiddenNodeId,
  getNodeIconFromTreeNode,
  getNodeLabelFromTreeNode,
} from './tree.story-fixtures.js'
import { useTreeCheckSelection } from './use-tree-check-selection.js'

type FileTreeOverrides = Partial<TreeProps<PageDocumentTreeNode>>

async function findSelectedTreeItem(
  canvas: ReturnType<typeof within>,
  name: RegExp,
) {
  const item = (await canvas.findByRole('treeitem', { name })) as HTMLElement
  expect(item).toBeTruthy()
  expect(item.dataset['selected']).toBe('true')
  return item
}

function expectItemInViewport(tree: HTMLElement, item: HTMLElement) {
  const treeRect = tree.getBoundingClientRect()
  const itemRect = item.getBoundingClientRect()
  expect(itemRect.top).toBeGreaterThanOrEqual(treeRect.top)
  expect(itemRect.bottom).toBeLessThanOrEqual(treeRect.bottom)
  return { treeRect, itemRect }
}

interface FileTreeStoryFrameProps extends FileTreeOverrides {
  createTree?: () => FileTreeResult
  height?: number
}

function FileTreeStoryFrame({
  createTree = createFileTree,
  height = 400,
  ...overrides
}: FileTreeStoryFrameProps) {
  const { doc, dataSource } = useMemo(() => createTree(), [createTree])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const handleDrop = useCallback(
    (event: TreeDropEvent) => {
      if (event.kind !== 'move') return
      doc.moveNodeRelativeTo(event.draggedId, event.targetId, event.position)
    },
    [doc],
  )
  return (
    <div style={{ height, width: 300 }}>
      <Tree
        dataSource={dataSource}
        getNodeLabel={getNodeLabelFromTreeNode}
        getNodeIcon={getNodeIconFromTreeNode}
        selectedId={selectedId}
        onSelectChange={setSelectedId}
        onDrop={handleDrop}
        defaultExpandedIds={[]}
        {...overrides}
      />
    </div>
  )
}

const staticNodeLabel = (node: StaticDataSourceNode) => node.label
const staticNodeIcon = (node: StaticDataSourceNode) => node.icon

const folderNode = (
  id: string,
  label: string,
  children: StaticTreeNode[],
): StaticTreeNode => ({ id, label, icon: <Folder />, children })
const fileNode = (id: string, label: string): StaticTreeNode => ({
  id,
  label,
  icon: <File />,
})

const controlledExpansionNodes: StaticTreeNode[] = [
  folderNode('documents', 'Documents', [fileNode('report', 'Report.pdf')]),
  folderNode('images', 'Images', [fileNode('photo', 'Photo.jpg')]),
]

const staticTreeNodes: StaticTreeNode[] = [
  folderNode('docs', 'Documents', [
    fileNode('report', 'Report.pdf'),
    fileNode('notes', 'Notes.txt'),
    fileNode('presentation', 'Slides.pptx'),
  ]),
  folderNode('images', 'Images', [
    fileNode('photo1', 'Photo1.jpg'),
    fileNode('photo2', 'Photo2.png'),
    folderNode('screenshots', 'Screenshots', [
      fileNode('screen1', 'Screen1.png'),
      fileNode('screen2', 'Screen2.png'),
    ]),
  ]),
  fileNode('readme', 'README.md'),
  fileNode('license', 'LICENSE'),
]

const checkableNodes: StaticTreeNode[] = [
  folderNode('docs', 'Documents', [
    fileNode('report', 'Report.pdf'),
    fileNode('notes', 'Notes.txt'),
  ]),
  folderNode('images', 'Images', [
    fileNode('photo1', 'Photo1.jpg'),
    fileNode('photo2', 'Photo2.png'),
  ]),
  fileNode('readme', 'README.md'),
]

/**
 * Virtualized tree component for displaying hierarchical data.
 * Supports any data source through the TreeDataSource interface,
 * including Yjs-backed documents and plain JavaScript trees.
 * Features drag-and-drop reordering, filtering, and full keyboard navigation.
 */
const meta = preview.meta({
  title: 'UI/Tree',
  component: Tree,
  parameters: {
    layout: 'padded',
  },
})

/**
 * Basic tree with expand/collapse functionality.
 */
export const Default = meta.story({
  render: () => <FileTreeStoryFrame />,
})

/**
 * Tree with search/filter functionality enabled.
 * Type in the search box to filter nodes by label.
 */
export const WithSearch = meta.story({
  render: () => <FileTreeStoryFrame showSearch />,
})

/**
 * Tree with controlled selection from outside.
 */
const packageTone = (dataSource: FileTreeResult['dataSource']) =>
  function getNodeTone(nodeId: string) {
    const node = dataSource.getNode(nodeId)
    return node && getNodeLabelFromTreeNode(node) === 'package.json'
      ? 'symbol'
      : undefined
  }

/** Rows with a tone colour their icon and label, hovered and selected ones too. */
export const WithTone = meta.story({
  render: function Render() {
    const { dataSource } = useMemo(createFileTree, [])
    const getNodeTone = useMemo(() => packageTone(dataSource), [dataSource])
    const [selectedId, setSelectedId] = useState<string | null>(null)
    return (
      <div style={{ height: 300, width: 300 }}>
        <Tree
          dataSource={dataSource}
          getNodeLabel={getNodeLabelFromTreeNode}
          getNodeIcon={getNodeIconFromTreeNode}
          getNodeTone={getNodeTone}
          selectedId={selectedId}
          onSelectChange={setSelectedId}
        />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const toned = await canvas.findByRole('treeitem', { name: 'package.json' })
    const plain = canvas.getByRole('treeitem', { name: 'README.md' })
    const colours = (row: HTMLElement) => [
      getComputedStyle(row).color,
      getComputedStyle(row.querySelector('svg')!).color,
    ]
    const [label, icon] = colours(toned)
    await expect(icon).toBe(label)
    await expect(colours(plain)).not.toContain(label)
    await userEvent.click(toned)
    await expect(toned).toHaveAttribute('aria-selected', 'true')
    await expect(colours(toned)).toEqual([label, label])
  },
})

export const WithSelection = meta.story({
  render: () => <FileTreeStoryFrame />,
})

function canDropIntoFolders(
  node: PageDocumentTreeNode,
  position: NodePosition,
) {
  return position === 'inside' ? node.data.type === 'folder' : true
}

/**
 * Tree with drag and drop reordering enabled.
 * Drag nodes to reorder them within the tree structure.
 */
export const DragAndDrop = meta.story({
  render: () => (
    <FileTreeStoryFrame enableDragDrop canDrop={canDropIntoFolders} />
  ),
})

function createLargeTree() {
  return createLargeTreeDoc(1000)
}

const dragEndSpy = fn()

/** The dragged row stays mounted while scrolled away; the drop alone ends the drag. */
export const VirtualizedDragKeepsSourceMounted = meta.story({
  render: () => (
    <FileTreeStoryFrame
      enableDragDrop
      canDrop={canDropIntoFolders}
      createTree={createLargeTree}
      height={600}
      onDragEnd={dragEndSpy}
    />
  ),
  play: async ({ canvasElement }) => {
    dragEndSpy.mockClear()
    const canvas = within(canvasElement)
    const tree = await canvas.findByRole('tree')
    const rows = () => within(tree).getAllByRole('treeitem')

    tree.scrollTop = tree.scrollHeight
    await waitFor(() => {
      const last = rows().at(-1)!
      expect(last.getAttribute('aria-posinset')).toBe(
        last.getAttribute('aria-setsize'),
      )
    })
    const source = rows().at(-1)!

    const dt = new DataTransfer()
    await dispatchDragEvent(source, 'dragStart', dt, centerOf(source))
    await waitFor(() => expect(source.dataset['dragging']).toBe('true'))

    tree.scrollTop = 0
    await waitFor(() => {
      expect(tree.scrollTop).toBe(0)
      expect(rows()[0]).toHaveTextContent('Top Folder 1')
    })
    expect(source.isConnected).toBe(true)

    const targetIndex = 3
    const target = rows()[targetIndex]!
    const targetRect = target.getBoundingClientRect()
    const point = { x: targetRect.left + 40, y: targetRect.top + 1 }
    await dispatchDragEvent(target, 'dragEnter', dt, point)
    await dispatchDragEvent(target, 'dragOver', dt, point)
    await waitFor(() =>
      expect(tree.querySelector('[data-position="before"]')).toBeTruthy(),
    )

    await dispatchDragEvent(target, 'drop', dt, point)

    await waitFor(() => {
      expect(dragEndSpy).toHaveBeenCalledTimes(1)
      expect(tree.querySelector('[data-dragging]')).toBeNull()
      expect(rows()[targetIndex]!.id).toBe(source.id)
    })

    await dispatchDragEvent(source, 'dragEnd', dt, point)
    expect(dragEndSpy).toHaveBeenCalledTimes(1)
  },
})

/** A drop anywhere outside the tree ends a tree-initiated drag. */
export const DropOutsideTreeResetsDragState = meta.story({
  render: () => (
    <FileTreeStoryFrame
      enableDragDrop
      canDrop={canDropIntoFolders}
      onDragEnd={dragEndSpy}
    />
  ),
  play: async ({ canvasElement }) => {
    dragEndSpy.mockClear()
    const canvas = within(canvasElement)
    const tree = await canvas.findByRole('tree')
    const source = within(tree).getAllByRole('treeitem')[0]!

    const dt = new DataTransfer()
    await dispatchDragEvent(source, 'dragStart', dt, centerOf(source))
    await waitFor(() => expect(source.dataset['dragging']).toBe('true'))

    const outside = { x: 0, y: 0 }
    await dispatchDragEvent(canvasElement, 'drop', dt, outside)

    await waitFor(() => {
      expect(dragEndSpy).toHaveBeenCalledTimes(1)
      expect(tree.querySelector('[data-dragging]')).toBeNull()
    })
  },
})

/**
 * Large tree with 1000+ nodes for virtualization testing.
 * Notice how scrolling remains smooth due to virtualization.
 */
export const LargeTree = meta.story({
  render: function LargeTreeStory() {
    const { dataSource } = useMemo(() => createLargeTreeDoc(1000), [])
    const [selectedId, setSelectedId] = useState<string | null>(null)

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
    )
  },
})

const rowActionNodes = Array.from({ length: 1000 }, (_, index) => ({
  id: `row-${index}`,
  label: `Row ${index}`,
}))

function RowActionsMenu() {
  return (
    <Menu.Root>
      <Menu.IconTrigger variant="ghost" size="sm" label="Row actions">
        <Ellipsis size={14} />
      </Menu.IconTrigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            <Menu.Item>Rename</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

const renderRowActions = () => <RowActionsMenu />

function RowActionsTree({
  nodes,
  height,
}: {
  nodes: StaticTreeNode[]
  height: number
}) {
  const dataSource = useMemo(() => createStaticDataSource(nodes), [nodes])
  return (
    <div style={{ height, width: 400 }}>
      <Tree
        dataSource={dataSource}
        getNodeLabel={staticNodeLabel}
        getNodeIcon={staticNodeIcon}
        renderNodeActions={renderRowActions}
      />
    </div>
  )
}

/** A thousand rows, each with an actions menu; all rows share one tooltip, which names the hovered trigger. */
export const LargeTreeWithRowActions = meta.story({
  render: () => <RowActionsTree nodes={rowActionNodes} height={600} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const row = await canvas.findByRole('treeitem', { name: 'Row 0' })
    await userEvent.hover(row)
    await userEvent.hover(
      within(row).getByRole('button', { name: 'Row actions' }),
    )
    await body.findByText('Row actions', {}, { timeout: 3000 })
  },
})

const nestedRowActionNodes = [
  { id: 'parent', label: 'Row 0', children: [{ id: 'child', label: 'Child' }] },
  { id: 'sibling', label: 'Row 1' },
]

/** Row actions keep to themselves: hidden ones are unreachable, ← returns to the tree, double-clicks leave the row alone. */
export const RowActionsInteraction = meta.story({
  render: () => <RowActionsTree nodes={nestedRowActionNodes} height={200} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const tree = canvas.getByRole('tree')
    tree.focus()
    const [first, second] = canvas.getAllByRole('treeitem')
    const actionsOf = (row: HTMLElement | undefined) =>
      within(row!).queryByRole('button', { name: 'Row actions' })

    await waitFor(() => expect(actionsOf(first)).toBeInTheDocument())
    expect(actionsOf(second)).toBeNull()

    actionsOf(first)!.focus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect(tree).toHaveFocus()

    await userEvent.dblClick(actionsOf(first)!)
    expect(first).toHaveAttribute('aria-expanded', 'false')
  },
})

/**
 * Large tree with a pre-selected node further down.
 * The tree automatically scrolls to the selected node on mount and
 * centers it in the viewport.
 */
export const LargeTreeWithDeepSelection = meta.story({
  render: function LargeTreeWithDeepSelectionStory() {
    const { dataSource, deepNodeId, deepNodeAncestors } = useMemo(
      () => createLargeTreeDoc(1000),
      [],
    )
    const [selectedId, setSelectedId] = useState<string | null>(deepNodeId)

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
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const tree = await canvas.findByRole('tree')

    const selectedItem = await findSelectedTreeItem(canvas, /TARGET FILE/u)
    const { treeRect, itemRect } = expectItemInViewport(tree, selectedItem)

    // Check that the item is roughly centered (within middle 60% of viewport)
    const treeCenter = treeRect.top + treeRect.height / 2
    const itemCenter = itemRect.top + itemRect.height / 2
    const tolerance = treeRect.height * 0.3
    expect(Math.abs(itemCenter - treeCenter)).toBeLessThan(tolerance)
  },
})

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
export const KeyboardNavigation = meta.story({
  render: () => <FileTreeStoryFrame />,
})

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
export const Accessibility = meta.story({
  render: () => <FileTreeStoryFrame />,
})

const renameSpy = fn()

/**
 * Read-only tree: selection still navigates, but rows cannot be renamed or
 * dragged even when `onRename` is set.
 */
export const ReadOnly = meta.story({
  render: () => <FileTreeStoryFrame readOnly onRename={renameSpy} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const srcFolder = await canvas.findByRole('treeitem', { name: /^src$/u })
    await userEvent.click(srcFolder)
    await waitFor(() => {
      expect(srcFolder).toHaveAttribute('aria-selected', 'true')
    })

    await userEvent.keyboard('{F2}')
    expect(canvas.queryByRole('textbox')).toBeNull()
  },
})

/**
 * Tree with all nodes expanded by default.
 */
export const ExpandedByDefault = meta.story({
  render: function ExpandedByDefaultStory() {
    const { doc, dataSource } = useMemo(() => createFileTree(), [])
    const [selectedId, setSelectedId] = useState<string | null>(null)

    const allFolderIds = useMemo(() => {
      const ids: string[] = []
      function collectFolders(parentId: string) {
        const children = doc.getChildren(parentId)
        for (const childId of children) {
          const node = doc.getNode(childId)
          if (node?.type === 'folder') {
            ids.push(childId)
            collectFolders(childId)
          }
        }
      }
      collectFolders('root')
      return ids
    }, [doc])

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
    )
  },
})

/**
 * Tests auto-expansion when selecting a hidden node from outside.
 *
 * This simulates clicking on an element in an editor canvas that corresponds
 * to a node deep in a collapsed tree structure. The tree automatically expands
 * ancestor folders to reveal and scroll to the selected node.
 *
 * **Target:** `src/components/Button.tsx`
 */
export const AutoExpandOnSelection = meta.story({
  render: function AutoExpandOnSelectionStory() {
    const { doc, dataSource } = useMemo(() => createFileTree(), [])
    const [selectedId, setSelectedId] = useState<string | null>(null)

    // Find a deeply nested node ID (a file inside components folder)
    const hiddenNodeId = useMemo(() => findHiddenNodeId(doc), [doc])

    const handleSelectHiddenNode = useCallback(() => {
      if (hiddenNodeId) {
        setSelectedId(hiddenNodeId)
      }
    }, [hiddenNodeId])

    const handleClearSelection = useCallback(() => {
      setSelectedId(null)
    }, [])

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
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Wait for tree to be rendered
    const tree = await canvas.findByRole('tree')

    // Initial state: verify the hidden node is NOT visible
    const initialItems = canvasElement.querySelectorAll('[role="treeitem"]')
    const initialLabels = Array.from(initialItems).map(
      (item) => item.textContent,
    )

    // Button.tsx should NOT be visible initially
    expect(initialLabels.some((label) => label?.includes('Button.tsx'))).toBe(
      false,
    )

    // Verify 'src' folder is visible but collapsed
    const srcFolder = Array.from(initialItems).find((item) =>
      item.textContent?.includes('src'),
    )
    expect(srcFolder).toBeTruthy()
    expect(srcFolder?.getAttribute('aria-expanded')).toBe('false')

    // Click the button to select the hidden node
    const selectButton = canvas.getByTestId('select-hidden-node')
    await userEvent.click(selectButton)

    const selectedItem = await findSelectedTreeItem(canvas, /Button\.tsx/u)

    // Verify the ancestors are now expanded
    const srcFolderAfter = await canvas.findByRole('treeitem', {
      name: /^src$/u,
    })
    const componentsFolderAfter = await canvas.findByRole('treeitem', {
      name: /components/u,
    })

    expect(srcFolderAfter.getAttribute('aria-expanded')).toBe('true')
    expect(componentsFolderAfter.getAttribute('aria-expanded')).toBe('true')

    expectItemInViewport(tree, selectedItem)
  },
})

/**
 * Controlled expansion: the parent owns `expandedIds` and hears about
 * store-initiated changes (chevron, keyboard, drag auto-expand) via
 * `onExpandedChange`. A later parent-driven Set update must preserve nodes the
 * user expanded manually (regression: internal changes were swallowed in
 * controlled mode, so the next parent update collapsed them).
 */
export const ControlledExpansion = meta.story({
  render: function ControlledExpansionStory() {
    const dataSource = useMemo(
      () => createStaticDataSource(controlledExpansionNodes),
      [],
    )
    const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set())

    const handleExpandImages = useCallback(() => {
      setExpandedIds((prev) => new Set([...prev, 'images']))
    }, [])

    return (
      <div
        style={{
          height: 400,
          width: 300,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <Button
          variant="secondary"
          data-testid="expand-images"
          onClick={handleExpandImages}
        >
          Expand Images
        </Button>
        <div style={{ flex: 1, minHeight: 0 }}>
          <Tree
            dataSource={dataSource}
            getNodeLabel={staticNodeLabel}
            getNodeIcon={staticNodeIcon}
            expandedIds={expandedIds}
            onExpandedChange={setExpandedIds}
          />
        </div>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('tree')

    const documentsRow = await canvas.findByRole('treeitem', {
      name: /Documents/u,
    })
    await userEvent.click(
      within(documentsRow).getByRole('button', { name: 'Expand' }),
    )
    await canvas.findByRole('treeitem', { name: /Report/u })

    await userEvent.click(canvas.getByTestId('expand-images'))
    await canvas.findByRole('treeitem', { name: /Photo/u })
    await waitFor(() =>
      expect(
        canvas
          .getByRole('treeitem', { name: /Images/u })
          .getAttribute('aria-expanded'),
      ).toBe('true'),
    )

    expect(
      canvas
        .getByRole('treeitem', { name: /Documents/u })
        .getAttribute('aria-expanded'),
    ).toBe('true')
    expect(
      canvas.getByRole('treeitem', { name: /Report/u }),
    ).toBeInTheDocument()
  },
})

/**
 * Tests that tree items re-render when node data changes.
 * This verifies the useTreeNodeData hook and subscribeToNode integration.
 */
export const NodeDataReactivity = meta.story({
  render: function NodeDataReactivityStory() {
    const { doc, dataSource } = useMemo(() => createFileTree(), [])
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [updateCount, setUpdateCount] = useState(0)

    const testNodeId = useMemo(() => {
      const rootChildren = doc.getChildren('root')
      for (const childId of rootChildren) {
        const node = doc.getNode(childId)
        if (node?.type === 'file') {
          return childId
        }
      }
      // Fallback to first child
      return rootChildren[0]
    }, [doc])

    const handleUpdateNode = useCallback(() => {
      if (testNodeId) {
        const count = updateCount + 1
        doc.updateNode(testNodeId, { name: `Updated File ${count}` })
        setUpdateCount(count)
      }
    }, [doc, testNodeId, updateCount])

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
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Wait for tree to be rendered
    await canvas.findByRole('tree')

    // Find the initial file (should be something like "package.json" or similar)
    const initialItems = canvasElement.querySelectorAll('[role="treeitem"]')
    expect(initialItems.length).toBeGreaterThan(0)

    // Click the update button
    const updateButton = canvas.getByTestId('update-node-btn')
    await userEvent.click(updateButton)

    // Verify the node label has been updated
    const updatedItem = await canvas.findByRole('treeitem', {
      name: /Updated File 1/u,
    })
    expect(updatedItem).toBeTruthy()

    // Click again to verify multiple updates work
    await userEvent.click(updateButton)

    const updatedItem2 = await canvas.findByRole('treeitem', {
      name: /Updated File 2/u,
    })
    expect(updatedItem2).toBeTruthy()

    // Verify the old label is gone
    const oldItem = canvasElement.querySelector(
      '[role="treeitem"][aria-label*="Updated File 1"]',
    )
    expect(oldItem).toBeNull()
  },
})

/**
 * Tree using plain JavaScript data without Yjs/CRDT.
 * Demonstrates the decoupled data source pattern.
 */
export const StaticTree = meta.story({
  render: function StaticTreeStory() {
    const dataSource = useMemo(
      () => createStaticDataSource(staticTreeNodes),
      [],
    )
    const [selectedId, setSelectedId] = useState<string | null>(null)

    return (
      <div style={{ height: 400, width: 300 }}>
        <Tree
          dataSource={dataSource}
          getNodeLabel={staticNodeLabel}
          getNodeIcon={staticNodeIcon}
          selectedId={selectedId}
          onSelectChange={setSelectedId}
          defaultExpandedIds={[]}
        />
      </div>
    )
  },
})

/**
 * Inline-rename via F2. Enter commits, Escape cancels; focus returns to the
 * tree row so keyboard navigation continues seamlessly.
 */
export const InlineRename = meta.story({
  render: function InlineRenameStory() {
    const [labels, setLabels] = useState<Record<string, string>>({
      'doc-1': 'Hero',
      'doc-2': 'Article',
      'doc-3': 'Footer',
    })

    const staticNodes = useMemo<StaticTreeNode[]>(
      () =>
        Object.entries(labels).map(([id, label]) => ({
          id,
          label,
          icon: <File />,
        })),
      [labels],
    )

    const dataSource = useMemo(
      () => createStaticDataSource(staticNodes),
      [staticNodes],
    )

    const handleRename = useCallback((nodeId: string, newLabel: string) => {
      setLabels((prev) => ({ ...prev, [nodeId]: newLabel }))
    }, [])

    return (
      <div style={{ height: 240, width: 300 }} data-testid="rename-tree">
        <Tree
          dataSource={dataSource}
          getNodeLabel={staticNodeLabel}
          getNodeIcon={staticNodeIcon}
          onRename={handleRename}
        />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const tree = await canvas.findByRole('tree')

    const heroRow = await canvas.findByRole('treeitem', { name: /Hero/u })
    await userEvent.click(heroRow)
    expect(document.activeElement).toBe(tree)

    // F2 enters edit mode, focus moves to the rename input.
    await userEvent.keyboard('{F2}')
    const renameInput = await canvas.findByLabelText('Rename Hero')
    expect(document.activeElement).toBe(renameInput)

    // Escape cancels: row label unchanged, focus returns to the tree.
    await userEvent.keyboard('{Escape}')
    expect(canvas.queryByLabelText('Rename Hero')).toBeNull()
    expect(document.activeElement).toBe(tree)
    expect(canvas.getByRole('treeitem', { name: /Hero/u })).toBeTruthy()

    // F2 again, type a new label, Enter commits.
    await userEvent.keyboard('{F2}')
    const renameInput2 = await canvas.findByLabelText('Rename Hero')
    expect(document.activeElement).toBe(renameInput2)
    await userEvent.clear(renameInput2)
    await userEvent.type(renameInput2, 'Header')
    await userEvent.keyboard('{Enter}')

    expect(canvas.queryByLabelText(/Rename/u)).toBeNull()
    expect(document.activeElement).toBe(tree)
    expect(
      await canvas.findByRole('treeitem', { name: /Header/u }),
    ).toBeTruthy()
    expect(canvas.queryByRole('treeitem', { name: /^Hero/u })).toBeNull()

    // Mouse pattern: click a selected node a second time → enters rename mode.
    const articleRow = await canvas.findByRole('treeitem', { name: /Article/u })
    await userEvent.click(articleRow) // first click selects
    await userEvent.click(articleRow) // second click triggers rename (after 250ms)
    const renameInput3 = await canvas.findByLabelText(
      'Rename Article',
      undefined,
      {
        timeout: 1000,
      },
    )
    expect(document.activeElement).toBe(renameInput3)
    await userEvent.keyboard('{Escape}')
    expect(canvas.queryByLabelText('Rename Article')).toBeNull()
  },
})

/**
 * Checkbox multi-selection composed into the Tree: a checkbox is rendered per
 * row via the `renderNodeLeading` slot, and all selection logic (cascade,
 * indeterminate state, compact value) lives in the standalone
 * `useTreeCheckSelection` hook — outside the Tree itself.
 */
export const Checkable = meta.story({
  parameters: {
    a11y: { test: 'error' },
  },
  render: function CheckableStory() {
    const dataSource = useMemo(() => createStaticDataSource(checkableNodes), [])
    const resolveLabel = useCallback(
      (nodeId: string) => dataSource.getNode(nodeId)?.label ?? nodeId,
      [dataSource],
    )

    const selection = useTreeCheckSelection(dataSource, {
      defaultValue: ['report'],
    })

    const renderNodeLeading = useCallback(
      (nodeId: string) => (
        <Checkbox
          size="sm"
          aria-label={resolveLabel(nodeId)}
          checked={selection.getState(nodeId) === 'checked'}
          indeterminate={selection.getState(nodeId) === 'indeterminate'}
          onCheckedChange={() => selection.toggle(nodeId)}
        />
      ),
      [resolveLabel, selection],
    )

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          height: 400,
          width: 300,
        }}
      >
        <Tree
          dataSource={dataSource}
          getNodeLabel={staticNodeLabel}
          getNodeIcon={staticNodeIcon}
          renderNodeLeading={renderNodeLeading}
          onNodeActivate={selection.toggle}
          showSearch
          defaultExpandedIds={['docs', 'images']}
        />
        <p
          data-testid="selection-status"
          style={{
            fontSize: '0.75rem',
            color: 'var(--blocks-muted-foreground)',
          }}
        >
          Selected:{' '}
          {selection.value.length > 0 ? selection.value.join(', ') : '∅'}
        </p>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const search = await canvas.findByRole('combobox')

    // Down from the search box moves into the list without leaving the input.
    await userEvent.click(search)
    await userEvent.keyboard('{ArrowDown}')

    expect(document.activeElement).toBe(search)
    expect(search.getAttribute('aria-activedescendant')).toBeTruthy()

    const docsRow = await canvas.findByRole('treeitem', { name: /Documents/u })
    expect(docsRow.dataset['focused']).toBe('true')

    // Left/Right collapse/expand the focused folder from the (empty) search box.
    expect(docsRow.getAttribute('aria-expanded')).toBe('true')
    const expectDocsExpanded = (expanded: string) =>
      waitFor(() => {
        expect(
          canvas.getByRole('treeitem', { name: /Documents/u }),
        ).toHaveAttribute('aria-expanded', expanded)
      })
    await userEvent.keyboard('{ArrowLeft}')
    await expectDocsExpanded('false')
    await userEvent.keyboard('{ArrowRight}')
    await expectDocsExpanded('true')

    // Enter activates the focused row — here it toggles the checkbox (cascades
    // to the whole subtree → compact value collapses to the parent).
    await userEvent.keyboard('{Enter}')

    await waitFor(() => {
      expect(canvas.getByTestId('selection-status').textContent).toContain(
        'docs',
      )
    })
    expect(document.activeElement).toBe(search)

    // Mouse-clicking a leading checkbox toggles it but keeps focus on the tree
    // container (not the checkbox), so arrow keys still navigate rows.
    const photo1 = await canvas.findByRole('checkbox', { name: 'Photo1.jpg' })
    await userEvent.click(photo1)
    expect(photo1).toBeChecked()

    const tree = canvas.getByRole('tree')
    expect(document.activeElement).toBe(tree)
    const expectFocusedRow = (name: RegExp) =>
      expect(canvas.getByRole('treeitem', { name })).toHaveAttribute(
        'data-focused',
        'true',
      )
    expectFocusedRow(/Photo1/u)

    await userEvent.keyboard('{ArrowUp}')
    expectFocusedRow(/Images/u)
    expect(document.activeElement).toBe(tree)
  },
})
