import { findNode, type TreeRows } from './compute-drop-target.js'

export function computeSortPath(
  nodes: TreeRows,
  parentId: string | null,
  orderIndex: string,
) {
  if (!parentId) return orderIndex
  const parent = findNode(nodes, parentId)
  return (parent?.sortPath ?? '') + '/' + orderIndex
}
