import { NODE_TYPE_SLOT, type PageDocument, type SchemaRegistry } from '#cms'

type Doc = PageDocument<SchemaRegistry>

/** Whether `nodeId` is a component or symbol reference; slots and the root are structural. */
export function isSelectableNode(doc: Doc, nodeId: string) {
  const type = doc.getNodeType(nodeId)
  return type != null && type !== NODE_TYPE_SLOT
}

/** Whether components of `type` declare slots, i.e. can take children. */
export function typeAcceptsChildren(
  registry: SchemaRegistry,
  type: string | null,
) {
  return Object.keys((type && registry[type]?.slots) ?? {}).length > 0
}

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

/** Where the selection moves once `nodeId` is removed: next sibling, previous sibling, then parent. */
export function selectionAfterRemoval(doc: Doc, nodeId: string) {
  return (
    siblingOf(doc, nodeId, 1) ??
    siblingOf(doc, nodeId, -1) ??
    parentNodeOf(doc, nodeId)
  )
}
