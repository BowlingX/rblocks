import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import {
  canDropNodes,
  duplicateNodeCommand,
  isSelectableNode,
  moveNodeByCommand,
  moveNodesCommand,
  removeNodeCommand,
  renameNodeCommand,
  undoableEdit,
} from '@rblocks/core/cms/document.js'

import type { NodeTarget } from '#protocol'
import type { SelectionStore } from '#selection'

import { selectNodes } from '#selection'
import { BridgeError } from '#transport'

type Doc = PageDocument<SchemaRegistry>

function requireComponent(doc: Doc, nodeId: string) {
  if (!isSelectableNode(doc, nodeId)) {
    throw new BridgeError({
      code: 'not_found',
      message: `No component ${nodeId}`,
    })
  }
}

/** Deletes a component as one undo step; a selected one hands the selection to the node that follows it. */
export function removeNode(
  doc: Doc,
  selection: SelectionStore,
  nodeId: string,
) {
  requireComponent(doc, nodeId)
  const selected = selection.getState().nodeIds
  const nextNodeId = removeNodeCommand(doc, nodeId)
  if (selected.includes(nodeId)) {
    const remaining = selected.filter(
      (id) => id !== nodeId && isSelectableNode(doc, id),
    )
    const handOver = remaining.length === 0 && nextNodeId
    selectNodes(selection, handOver ? [nextNodeId] : remaining)
  }
  return { nextNodeId }
}

/** Places a copy after a component as one undo step and selects it. */
export function duplicateNode(
  doc: Doc,
  selection: SelectionStore,
  nodeId: string,
) {
  requireComponent(doc, nodeId)
  const copy = duplicateNodeCommand(doc, nodeId)
  selectNodes(selection, [copy])
  return { nodeId: copy }
}

/** Moves components to a target in order as one undo step; throws `rejected` for a target the drop rules forbid. */
export function moveNodes(
  doc: Doc,
  nodeIds: readonly string[],
  target: NodeTarget,
) {
  for (const nodeId of nodeIds) requireComponent(doc, nodeId)
  if (!canDropNodes(doc, nodeIds, target)) {
    throw new BridgeError({
      code: 'rejected',
      message: `${target.nodeId} does not take these nodes ${target.position} it`,
    })
  }
  moveNodesCommand(doc, nodeIds, target)
}

/** Swaps a component with its neighbour as one undo step; false without one. */
export function moveNodeBy(doc: Doc, nodeId: string, offset: -1 | 1) {
  requireComponent(doc, nodeId)
  return { ran: moveNodeByCommand(doc, nodeId, offset) }
}

/** Names a component as one undo step. */
export function renameNode(doc: Doc, nodeId: string, name: string) {
  requireComponent(doc, nodeId)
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
