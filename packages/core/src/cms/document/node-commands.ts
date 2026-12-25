import type { PageDocument } from './create-page-document.js'
import type { NodeSnapshot } from './node-snapshot.js'
import type { NodeTarget } from './node-target.js'
import type { PreparedSymbol } from './symbol-from-node.js'
import type { SchemaRegistry } from './types.js'

import { selectionAfterRemoval, siblingOf } from './node-relations.js'
import { isSelectableNode } from './outline.js'

type Doc = PageDocument<SchemaRegistry>

/** Runs `edit` as its own undo step, so it never merges into the edit before it. */
export function undoableEdit<T>(doc: Doc, edit: () => T): T {
  doc.undoManager.stopCapturing()
  return edit()
}

/** Deletes `nodeId` as its own undo step; returns the node to select next: its next sibling, previous sibling or parent. */
export function removeNodeCommand(doc: Doc, nodeId: string) {
  return undoableEdit(doc, () => {
    const next = selectionAfterRemoval(doc, nodeId)
    doc.deleteNode(nodeId)
    return next
  })
}

/** Places a copy of `nodeId` right after it as its own undo step; returns the copy. */
export function duplicateNodeCommand(doc: Doc, nodeId: string) {
  return undoableEdit(doc, () => doc.duplicateNode(nodeId))
}

/** Moves `nodeIds` to `target` in order, each after the one before, as one undo step. */
export function moveNodesCommand(
  doc: Doc,
  nodeIds: readonly string[],
  target: NodeTarget,
) {
  undoableEdit(doc, () =>
    doc.ydoc.transact(() => {
      let anchor = target
      for (const nodeId of nodeIds) {
        doc.moveNodeRelativeTo(
          nodeId,
          anchor.nodeId,
          anchor.position,
          anchor.slotName ?? undefined,
        )
        anchor = { nodeId, position: 'after' }
      }
    }),
  )
}

/** Moves `nodeId` to `target` as its own undo step. */
export function moveNodeCommand(doc: Doc, nodeId: string, target: NodeTarget) {
  moveNodesCommand(doc, [nodeId], target)
}

/** Names a component; false for a node that is none. Not an undo step of its own, as in the structure tree. */
export function renameNodeCommand(doc: Doc, nodeId: string, name: string) {
  if (!isSelectableNode(doc, nodeId)) return false
  doc.setNodeName(nodeId, name)
  return true
}

/** Swaps `nodeId` with its previous (`-1`) or next (`1`) sibling as its own undo step; false when there is none. */
export function moveNodeByCommand(doc: Doc, nodeId: string, offset: -1 | 1) {
  const sibling = siblingOf(doc, nodeId, offset)
  if (!sibling) return false
  const position = offset < 0 ? 'before' : 'after'
  moveNodeCommand(doc, nodeId, { nodeId: sibling, position })
  return true
}

/** Adds a component of `type` at `target` as its own undo step; returns the new node. */
export function insertNodeCommand(doc: Doc, type: string, target: NodeTarget) {
  return undoableEdit(doc, () =>
    doc.addNodeRelativeTo(
      target.nodeId,
      target.position,
      type,
      undefined,
      target.slotName ?? undefined,
    ),
  )
}

/** Inserts a reference to the symbol `symbolId` at `target` as its own undo step; returns the new node. */
export function insertSymbolCommand(
  doc: Doc,
  { symbolId, name }: { symbolId: string; name: string | undefined },
  target: NodeTarget,
) {
  return undoableEdit(doc, () =>
    doc.addSymbolRefRelativeTo(
      target.nodeId,
      target.position,
      symbolId,
      name,
      target.slotName ?? undefined,
    ),
  )
}

/** Puts a node that shows `symbol` in the place of the component `nodeId` as its own undo step; returns the new node, null when the component is gone. */
export function placeSymbolCommand(
  doc: Doc,
  nodeId: string,
  symbol: PreparedSymbol,
  name: string,
) {
  return undoableEdit(doc, () => doc.commitPreparedSymbol(nodeId, symbol, name))
}

/** Puts what the symbol of `nodeId` holds in the node's place as its own undo step; returns the new nodes. */
export function unlinkSymbolCommand(doc: Doc, nodeId: string) {
  return undoableEdit(doc, () => doc.unlinkSymbol(nodeId))
}

/** Inserts a copy of `snapshot` at `target` as its own undo step; returns the new node. */
export function pasteNodeCommand(
  doc: Doc,
  snapshot: NodeSnapshot,
  target: NodeTarget,
) {
  return undoableEdit(doc, () =>
    doc.pasteNode(
      snapshot,
      target.nodeId,
      target.position,
      target.slotName ?? undefined,
    ),
  )
}
