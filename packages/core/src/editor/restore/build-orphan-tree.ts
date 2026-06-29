import type { OrphanedDocumentRow } from '#cms/restore'

export type OrphanedTreeRow = OrphanedDocumentRow & {
  subRows?: Array<OrphanedTreeRow>
}

export function buildOrphanTree(
  rows: readonly OrphanedDocumentRow[],
): Array<OrphanedTreeRow> {
  const nodes: Array<OrphanedTreeRow> = []
  const byNodeId = new Map<string, OrphanedTreeRow>()
  for (const row of rows) {
    const node: OrphanedTreeRow = { ...row }
    nodes.push(node)
    if (node.nodeId) byNodeId.set(node.nodeId, node)
  }

  const roots: Array<OrphanedTreeRow> = []
  for (const node of nodes) {
    const parent = node.parentNodeId
      ? byNodeId.get(node.parentNodeId)
      : undefined
    if (parent && parent !== node) {
      ;(parent.subRows ??= []).push(node)
    } else {
      roots.push(node)
    }
  }
  return roots
}
