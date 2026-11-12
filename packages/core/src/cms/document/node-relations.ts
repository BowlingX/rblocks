import type { PageDocument } from './create-page-document.js'

import { NODE_TYPE_SLOT, type SchemaRegistry } from './types.js'

type Doc = PageDocument<SchemaRegistry>

/** The component whose slot holds `nodeId`; null at the document root. */
export function parentNodeOf(doc: Doc, nodeId: string) {
  const slot = doc.tree.getNodeParentFromKey(nodeId)
  if (!slot || doc.getNodeType(slot) !== NODE_TYPE_SLOT) return null
  return doc.tree.getNodeParentFromKey(slot)
}

/** The neighbour before (`-1`) or after (`1`) `nodeId` in the same slot. */
export function siblingOf(doc: Doc, nodeId: string, offset: -1 | 1) {
  const parent = doc.tree.getNodeParentFromKey(nodeId)
  if (!parent) return null
  const siblings = doc.getChildren(parent)
  const index = siblings.indexOf(nodeId)
  if (index === -1) return null
  return siblings[index + offset] ?? null
}

/** The first node in the first non-empty slot of `nodeId`. */
export function firstChildOf(doc: Doc, nodeId: string) {
  for (const slot of doc.getChildren(nodeId)) {
    const [first] = doc.getChildren(slot)
    if (first) return first
  }
  return null
}

function siblingStaying(
  doc: Doc,
  nodeId: string,
  offset: -1 | 1,
  removed: ReadonlySet<string> | undefined,
) {
  let sibling = siblingOf(doc, nodeId, offset)
  while (sibling !== null && removed?.has(sibling)) {
    sibling = siblingOf(doc, sibling, offset)
  }
  return sibling
}

/** Where the selection moves once `nodeId` and the siblings in `removed` are removed: next sibling, previous sibling, then parent. */
export function selectionAfterRemoval(
  doc: Doc,
  nodeId: string,
  removed?: ReadonlySet<string>,
) {
  return (
    siblingStaying(doc, nodeId, 1, removed) ??
    siblingStaying(doc, nodeId, -1, removed) ??
    parentNodeOf(doc, nodeId)
  )
}
