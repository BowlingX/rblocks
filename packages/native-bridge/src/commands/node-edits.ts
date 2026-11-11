import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import {
  canDropNodes,
  isSelectableNode,
  moveNodesCommand,
  type NodeTarget as CoreNodeTarget,
  parentNodeOf,
  renameNodeCommand,
  siblingOf,
  undoableEdit,
} from '@rblocks/core/cms/document.js'

import type { NodeTarget } from '#protocol'
import type { SelectionStore } from '#selection'

import { selectNodes } from '#selection'
import { BridgeError } from '#transport'

type Doc = PageDocument<SchemaRegistry>

function requireComponents(doc: Doc, nodeIds: readonly string[]) {
  const missing = nodeIds.find((nodeId) => !isSelectableNode(doc, nodeId))
  if (missing !== undefined) {
    throw new BridgeError({
      code: 'not_found',
      message: `No component ${missing}`,
    })
  }
}

/** One undo step of several document edits. */
function editAsOne<T>(doc: Doc, edit: () => T): T {
  let result: T | undefined
  undoableEdit(doc, () =>
    doc.ydoc.transact(() => {
      result = edit()
    }),
  )
  return result as T
}

/** The nearest neighbour of `nodeId` that stays, else its parent. */
function survivorOf(doc: Doc, nodeId: string, removed: ReadonlySet<string>) {
  for (const offset of [1, -1] as const) {
    let sibling = siblingOf(doc, nodeId, offset)
    while (sibling !== null && removed.has(sibling)) {
      sibling = siblingOf(doc, sibling, offset)
    }
    if (sibling !== null) return sibling
  }
  return parentNodeOf(doc, nodeId)
}

export function coreTarget({ targetId, position }: NodeTarget): CoreNodeTarget {
  return { nodeId: targetId, position }
}

/** Deletes components as one undo step; when the selection loses them, it goes to the remaining selected nodes, else to the node that follows the last. */
export function removeNodes(
  doc: Doc,
  selection: SelectionStore,
  nodeIds: readonly string[],
) {
  requireComponents(doc, nodeIds)
  const removed = new Set(nodeIds)
  const nextNodeId = survivorOf(doc, nodeIds.at(-1)!, removed)
  const selected = selection.getState().nodeIds
  editAsOne(doc, () => {
    for (const nodeId of nodeIds) doc.deleteNode(nodeId)
  })
  if (selected.some((nodeId) => removed.has(nodeId))) {
    const remaining = selected.filter((nodeId) => isSelectableNode(doc, nodeId))
    const handOver = remaining.length === 0 && nextNodeId
    selectNodes(selection, handOver ? [nextNodeId] : remaining)
  }
  return { nextNodeId }
}

/** Places a copy after each component as one undo step and selects the copies. */
export function duplicateNodes(
  doc: Doc,
  selection: SelectionStore,
  nodeIds: readonly string[],
) {
  requireComponents(doc, nodeIds)
  const copies = editAsOne(doc, () =>
    nodeIds.map((nodeId) => doc.duplicateNode(nodeId)),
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

/** Moves components past the sibling before the first or after the last as one undo step; false without one. */
export function moveNodesBy(
  doc: Doc,
  nodeIds: readonly string[],
  offset: -1 | 1,
) {
  requireComponents(doc, nodeIds)
  const edge = offset < 0 ? nodeIds[0] : nodeIds.at(-1)
  const sibling = edge ? siblingOf(doc, edge, offset) : null
  if (!sibling) return { ran: false }
  const position = offset < 0 ? 'before' : 'after'
  moveNodesCommand(doc, nodeIds, { nodeId: sibling, position })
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
