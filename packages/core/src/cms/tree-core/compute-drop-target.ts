import { generateKeyBetween } from 'fractional-indexing'

import type { DropPosition } from '#/ui/tree/tree-context.jsx'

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

function keyBetween(before: string | null, after: string | null) {
  if (before !== null && after !== null && before >= after) {
    return generateKeyBetween(before, null)
  }
  return generateKeyBetween(before, after)
}

export function computeDropTarget(
  nodes: TreeRows,
  { draggedId, targetId, position }: ReorderRequest,
): DropTarget {
  if (position === 'inside') {
    const siblings = getSiblings(nodes, targetId, draggedId)
    return {
      parentId: targetId,
      orderIndex: generateKeyBetween(siblings.at(-1) ?? null, null),
    }
  }

  const targetNode = findNode(nodes, targetId)
  const targetParentId = targetNode?.parentId ?? null
  const targetOrder = targetNode?.orderIndex ?? null
  const siblings = getSiblings(nodes, targetParentId, draggedId)

  if (targetOrder === null) {
    return {
      parentId: targetParentId,
      orderIndex: generateKeyBetween(siblings.at(-1) ?? null, null),
    }
  }

  const before =
    position === 'before' ? nearestBelow(siblings, targetOrder) : targetOrder
  const after =
    position === 'before' ? targetOrder : nearestAbove(siblings, targetOrder)

  return {
    parentId: targetParentId,
    orderIndex: keyBetween(before, after),
  }
}
