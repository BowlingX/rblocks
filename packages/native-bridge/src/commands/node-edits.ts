import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import {
  canDropNodes,
  isSelectableNode,
  moveNodesCommand,
  type NodeTarget as CoreNodeTarget,
  renameNodeCommand,
  selectionAfterRemoval,
  siblingOf,
  undoableEdit,
} from '@rblocks/core/cms/document.js'

import type { NodeTarget } from '#protocol'
import type { SelectionStore } from '#selection'

import { selectNodes } from '#selection'
import { BridgeError } from '#transport'

type Doc = PageDocument<SchemaRegistry>

/** Throws `not_found` unless every id names a component of the document. */
export function requireComponents(doc: Doc, nodeIds: readonly string[]) {
  const missing = nodeIds.find((nodeId) => !isSelectableNode(doc, nodeId))
  if (missing !== undefined) {
    throw new BridgeError({
      code: 'not_found',
      message: `No component ${missing}`,
    })
  }
}

/** One undo step of several document edits. */
export function editAsOne<T>(doc: Doc, edit: () => T): T {
  return undoableEdit(doc, () => doc.ydoc.transact(edit))
}

export function coreTarget({ targetId, position }: NodeTarget): CoreNodeTarget {
  return { nodeId: targetId, position }
}

function insideAnyOf(doc: Doc, nodeId: string, ids: ReadonlySet<string>) {
  for (
    let id: string | null | undefined = doc.tree.getNodeParentFromKey(nodeId);
    id;
    id = doc.tree.getNodeParentFromKey(id)
  ) {
    if (ids.has(id)) return true
  }
  return false
}

/** `nodeIds` without the nodes inside another of them. */
export function rootsOf(doc: Doc, nodeIds: readonly string[]) {
  const ids = new Set(nodeIds)
  return nodeIds.filter((nodeId) => !insideAnyOf(doc, nodeId, ids))
}

/** Deletes components and what they hold as one undo step; when the selection loses nodes, it goes to the remaining selected nodes, else to the node that follows the last. */
export function removeNodes(
  doc: Doc,
  selection: SelectionStore,
  nodeIds: readonly string[],
) {
  requireComponents(doc, nodeIds)
  const roots = rootsOf(doc, nodeIds)
  const nextNodeId = selectionAfterRemoval(doc, roots.at(-1)!, new Set(roots))
  const selected = selection.getState().nodeIds
  editAsOne(doc, () => {
    for (const nodeId of roots) doc.deleteNode(nodeId)
  })
  const remaining = selected.filter((nodeId) => isSelectableNode(doc, nodeId))
  if (remaining.length < selected.length) {
    const handOver = remaining.length === 0 && nextNodeId
    selectNodes(selection, handOver ? [nextNodeId] : remaining)
  }
  return { nextNodeId }
}

/** Places a copy after each component outside the others as one undo step and selects the copies. */
export function duplicateNodes(
  doc: Doc,
  selection: SelectionStore,
  nodeIds: readonly string[],
) {
  requireComponents(doc, nodeIds)
  const copies = editAsOne(doc, () =>
    rootsOf(doc, nodeIds).map((nodeId) => doc.duplicateNode(nodeId)),
  )
  selectNodes(selection, copies)
  return { nodeIds: copies }
}

/** Moves components to a target in order as one undo step; throws `rejected` for a target the drop rules forbid. */
export function moveNodes(
  doc: Doc,
  nodeIds: readonly string[],
  target: NodeTarget,
) {
  requireComponents(doc, nodeIds)
  const placement = coreTarget(target)
  if (!canDropNodes(doc, nodeIds, placement)) {
    throw new BridgeError({
      code: 'rejected',
      message: `${target.targetId} does not take these nodes ${target.position} it`,
    })
  }
  moveNodesCommand(doc, nodeIds, placement)
}

function inOneSlot(doc: Doc, nodeIds: readonly string[]) {
  const [first] = nodeIds
  const slot = first && doc.tree.getNodeParentFromKey(first)
  if (
    !slot ||
    nodeIds.some((nodeId) => doc.tree.getNodeParentFromKey(nodeId) !== slot)
  ) {
    return null
  }
  const order = doc.getChildren(slot)
  return nodeIds.toSorted((a, b) => order.indexOf(a) - order.indexOf(b))
}

/** The move by `offset` past the sibling before the first or after the last of `nodeIds`, in their slot's order; null unless they share a slot and the drop rules let them past it. */
export function edgeMove(doc: Doc, nodeIds: readonly string[], offset: -1 | 1) {
  const ordered = inOneSlot(doc, nodeIds)
  const edge = offset < 0 ? ordered?.at(0) : ordered?.at(-1)
  const sibling = edge ? siblingOf(doc, edge, offset) : null
  if (!ordered || !sibling) return null
  const target: CoreNodeTarget = {
    nodeId: sibling,
    position: offset < 0 ? 'before' : 'after',
  }
  return canDropNodes(doc, ordered, target)
    ? { nodeIds: ordered, target }
    : null
}

/** Moves components past the sibling before the first or after the last as one undo step; false unless {@link edgeMove} finds the move. */
export function moveNodesBy(
  doc: Doc,
  nodeIds: readonly string[],
  offset: -1 | 1,
) {
  requireComponents(doc, nodeIds)
  const move = edgeMove(doc, nodeIds, offset)
  if (!move) return { ran: false }
  moveNodesCommand(doc, move.nodeIds, move.target)
  return { ran: true }
}

/** Names a component as one undo step. */
export function renameNode(doc: Doc, nodeId: string, name: string) {
  requireComponents(doc, [nodeId])
  undoableEdit(doc, () => renameNodeCommand(doc, nodeId, name))
}

/** Undoes or redoes the last edit; ran is false when there was none. */
export function stepHistory(doc: Doc, direction: 'undo' | 'redo') {
  const { undoManager } = doc
  const ran =
    direction === 'undo' ? undoManager.canUndo() : undoManager.canRedo()
  if (direction === 'undo') undoManager.undo()
  else undoManager.redo()
  return { ran }
}
