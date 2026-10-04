import type { DropPosition } from './tree-context.js'
import type { TreeNode } from './tree-data-source.js'
import type { FlatTreeNode } from './use-flat-tree.js'

export interface DropIndicatorState {
  /** Target node ID */
  targetId: string
  /** Drop position */
  position: DropPosition
  /** Y offset for the indicator (absolute position) */
  y: number
  /** Indentation level for the indicator */
  depth: number
}

const DROP_THRESHOLD = 0.25
export const INDENT_PER_LEVEL = 16

/** Map a pointer position to the hovered row index, its in-row offset and the indent depth. */
export function locatePointer(
  container: HTMLElement,
  clientX: number,
  clientY: number,
  itemHeight: number,
) {
  const rect = container.getBoundingClientRect()
  const relativeY = clientY - rect.top + container.scrollTop
  const targetIndex = Math.floor(relativeY / itemHeight)
  return {
    targetIndex,
    offsetY: relativeY - targetIndex * itemHeight,
    cursorDepth: Math.max(
      0,
      Math.floor((clientX - rect.left) / INDENT_PER_LEVEL),
    ),
  }
}

/**
 * Calculate drop position based on cursor position within item bounds.
 * Top 25% = before, Bottom 25% = after, Middle 50% = inside (if allowed).
 */
export function calculateDropPosition(
  offsetY: number,
  itemHeight: number,
  canDropInside: boolean,
): DropPosition {
  const relativeY = offsetY / itemHeight
  if (relativeY < DROP_THRESHOLD) return 'before'
  if (relativeY > 1 - DROP_THRESHOLD) return 'after'
  return canDropInside ? 'inside' : 'after'
}

/** Check if dropping dragged node onto target would create a cycle. */
export function wouldCreateCycle(
  draggedId: string,
  targetId: string,
  getNodeById: (id: string) => FlatTreeNode | undefined,
) {
  if (draggedId === targetId) return true
  let current = getNodeById(targetId)
  while (current?.parentId) {
    if (current.parentId === draggedId) return true
    current = getNodeById(current.parentId)
  }
  return false
}

/** Index of the last visible descendant of a node in the flat list. */
export function findLastDescendantIndex(
  flatNodes: FlatTreeNode[],
  ancestorIndex: number,
  ancestorDepth: number,
) {
  let lastIndex = ancestorIndex
  for (let i = ancestorIndex + 1; i < flatNodes.length; i++) {
    if ((flatNodes[i]?.depth ?? 0) > ancestorDepth) {
      lastIndex = i
    } else {
      break
    }
  }
  return lastIndex
}

/** Walk up the tree to find an ancestor at the specified depth. */
export function findAncestorAtDepth(
  node: FlatTreeNode,
  targetDepth: number,
  getNodeById: (id: string) => FlatTreeNode | undefined,
) {
  let current: FlatTreeNode | undefined = node
  while (current && current.depth > targetDepth) {
    if (current.parentId) {
      current = getNodeById(current.parentId)
    } else {
      return null
    }
  }
  return current && current.depth === targetDepth ? current : null
}

interface ResolveDropIndicatorParams<TNode extends TreeNode> {
  flatNodes: FlatTreeNode[]
  targetNode: FlatTreeNode
  targetIndex: number
  offsetY: number
  cursorDepth: number
  draggedId: string | null
  itemHeight: number
  getNodeById: (id: string) => FlatTreeNode | undefined
  getNodeData: (id: string) => TNode | null
  canDrop?: (
    target: TNode,
    position: DropPosition,
    draggedId: string | null,
  ) => boolean
}

function isDropAllowed<TNode extends TreeNode>(
  { canDrop, draggedId }: ResolveDropIndicatorParams<TNode>,
  data: TNode | null,
  position: DropPosition,
) {
  if (!canDrop) return true
  return data ? canDrop(data, position, draggedId) : false
}

function dropData<TNode extends TreeNode>(
  { canDrop, getNodeData }: ResolveDropIndicatorParams<TNode>,
  id: string,
) {
  return canDrop ? getNodeData(id) : null
}

function droppableAncestor<TNode extends TreeNode>({
  targetNode,
  cursorDepth,
  draggedId,
  getNodeById,
}: ResolveDropIndicatorParams<TNode>) {
  if (cursorDepth >= targetNode.depth || !targetNode.parentId) return null
  const ancestor = findAncestorAtDepth(targetNode, cursorDepth, getNodeById)
  if (
    draggedId &&
    ancestor &&
    wouldCreateCycle(draggedId, ancestor.id, getNodeById)
  ) {
    return null
  }
  return ancestor
}

function resolveTargetDrop<TNode extends TreeNode>(
  params: ResolveDropIndicatorParams<TNode>,
): DropIndicatorState | null {
  const { targetNode, targetIndex, offsetY, itemHeight, canDrop } = params
  const data = dropData(params, targetNode.id)
  const position = calculateDropPosition(
    offsetY,
    itemHeight,
    canDrop ? isDropAllowed(params, data, 'inside') : targetNode.hasChildren,
  )
  if (!isDropAllowed(params, data, position)) return null

  return {
    targetId: targetNode.id,
    position,
    y: (targetIndex + (position === 'after' ? 1 : 0)) * itemHeight,
    depth: position === 'inside' ? targetNode.depth + 1 : targetNode.depth,
  }
}

/**
 * Pure resolution of the drop indicator from pointer geometry: prefers an
 * ancestor target when the cursor X sits at a shallower indent, otherwise the
 * hovered row. Returns `null` when the drop is disallowed. Exported for testing.
 */
export function resolveDropIndicator<TNode extends TreeNode>(
  params: ResolveDropIndicatorParams<TNode>,
): DropIndicatorState | null {
  const ancestor = droppableAncestor(params)
  if (!ancestor) return resolveTargetDrop(params)
  if (!isDropAllowed(params, dropData(params, ancestor.id), 'after'))
    return null

  const ancestorIndex = params.flatNodes.findIndex((n) => n.id === ancestor.id)
  const lastDescendantIndex = findLastDescendantIndex(
    params.flatNodes,
    ancestorIndex,
    ancestor.depth,
  )
  return {
    targetId: ancestor.id,
    position: 'after',
    y: (lastDescendantIndex + 1) * params.itemHeight,
    depth: ancestor.depth,
  }
}
