import type { DropPosition } from '#ui/tree/tree-context.jsx'

import { nextOrderIndex, orderIndexBetween } from '#cms/tree-order'

import { type TreeRowLike } from './types.js'

export type TreeRows = readonly TreeRowLike[]

export interface DropTarget {
  parentId: string | null
  orderIndex: string
}

export interface ReorderRequest {
  draggedId: string
  targetId: string
  position: DropPosition
}

export function findNode(nodes: TreeRows, nodeId: string) {
  return nodes.find((n) => n?.rowId === nodeId)
}

export function getSiblings(
  nodes: TreeRows,
  parentId: string | null,
  excludeId?: string,
) {
  return nodes
    .filter(
      (n) => n && (n.parentId ?? null) === parentId && n.rowId !== excludeId,
    )
    .map((n) => n!.orderIndex)
    .toSorted()
}

function nearestBelow(orders: string[], pivot: string) {
  let best: string | null = null
  for (const order of orders) {
    if (order < pivot && (best === null || order > best)) best = order
  }
  return best
}

function nearestAbove(orders: string[], pivot: string) {
  let best: string | null = null
  for (const order of orders) {
    if (order > pivot && (best === null || order < best)) best = order
  }
  return best
}

export function computeDropTarget(
  nodes: TreeRows,
  { draggedId, targetId, position }: ReorderRequest,
): DropTarget {
  if (position === 'inside') {
    return {
      parentId: targetId,
      orderIndex: nextOrderIndex(getSiblings(nodes, targetId, draggedId)),
    }
  }

  const targetNode = findNode(nodes, targetId)
  const targetParentId = targetNode?.parentId ?? null
  const targetOrder = targetNode?.orderIndex ?? null
  const siblings = getSiblings(nodes, targetParentId, draggedId)

  if (targetOrder === null) {
    return {
      parentId: targetParentId,
      orderIndex: nextOrderIndex(siblings),
    }
  }

  const before =
    position === 'before' ? nearestBelow(siblings, targetOrder) : targetOrder
  const after =
    position === 'before' ? targetOrder : nearestAbove(siblings, targetOrder)

  return {
    parentId: targetParentId,
    orderIndex: orderIndexBetween(before, after),
  }
}
