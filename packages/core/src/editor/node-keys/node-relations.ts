import type { SlotDef } from '#schema'

import { NODE_TYPE_SLOT, type PageDocument, type SchemaRegistry } from '#cms'

type Doc = PageDocument<SchemaRegistry>

/** Whether `nodeId` is a component or symbol reference; slots and the root are structural. */
export function isSelectableNode(doc: Doc, nodeId: string) {
  const type = doc.getNodeType(nodeId)
  return type != null && type !== NODE_TYPE_SLOT
}

/** The slots components of `type` declare; none for unknown types, slots and symbol references. */
export function slotsOf(
  registry: SchemaRegistry,
  type: string | null,
): Readonly<Record<string, SlotDef>> {
  return (type && registry[type]?.slots) || {}
}

/** Whether `draggedType` (any type when unknown) can go inside `node`; slot-less types are ruled out up front. */
export function canDropInside(
  doc: Pick<Doc, 'registry' | 'canDropType'>,
  node: { id: string; type: string | null },
  draggedType: string | null | undefined,
  slotName?: string,
) {
  if (Object.keys(slotsOf(doc.registry, node.type)).length === 0) return false
  return (
    !draggedType || doc.canDropType(draggedType, node.id, 'inside', slotName)
  )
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
