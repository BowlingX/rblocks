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

export function sameDropIndicator(
  a: DropIndicatorState | null,
  b: DropIndicatorState | null,
) {
  if (a === b) return true
  if (!a || !b) return false
  return (
    a.targetId === b.targetId &&
    a.position === b.position &&
    a.y === b.y &&
    a.depth === b.depth
  )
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

/**
 * Pure resolution of the drop indicator from pointer geometry: prefers an
 * ancestor target when the cursor X sits at a shallower indent, otherwise the
 * hovered row. Returns `null` when the drop is disallowed. Exported for testing.
 */
export function resolveDropIndicator<TNode extends TreeNode>({
  flatNodes,
  targetNode,
  targetIndex,
  offsetY,
  cursorDepth,
  draggedId,
  itemHeight,
  getNodeById,
  getNodeData,
  canDrop,
}: ResolveDropIndicatorParams<TNode>): DropIndicatorState | null {
  if (cursorDepth < targetNode.depth && targetNode.parentId) {
    const ancestor = findAncestorAtDepth(targetNode, cursorDepth, getNodeById)
    if (
      ancestor &&
      (!draggedId || !wouldCreateCycle(draggedId, ancestor.id, getNodeById))
    ) {
      if (canDrop) {
        const ancestorData = getNodeData(ancestor.id)
        if (!ancestorData || !canDrop(ancestorData, 'after', draggedId)) {
          return null
        }
      }
      const ancestorIndex = flatNodes.findIndex((n) => n.id === ancestor.id)
      const lastDescendantIndex = findLastDescendantIndex(
        flatNodes,
        ancestorIndex,
        ancestor.depth,
      )
      return {
        targetId: ancestor.id,
        position: 'after',
        y: (lastDescendantIndex + 1) * itemHeight,
        depth: ancestor.depth,
      }
    }
  }

  const targetNodeData = canDrop ? getNodeData(targetNode.id) : null
  const thisCanDropInside =
    targetNodeData && canDrop?.(targetNodeData, 'inside', draggedId)
  const position = calculateDropPosition(
    offsetY,
    itemHeight,
    canDrop ? Boolean(thisCanDropInside) : targetNode.hasChildren,
  )

  if (
    canDrop &&
    (!targetNodeData || !canDrop(targetNodeData, position, draggedId))
  ) {
    return null
  }

  let indicatorY = targetIndex * itemHeight
  if (position === 'after') {
    indicatorY += itemHeight
  }

  return {
    targetId: targetNode.id,
    position,
    y: indicatorY,
    depth: position === 'inside' ? targetNode.depth + 1 : targetNode.depth,
  }
}
