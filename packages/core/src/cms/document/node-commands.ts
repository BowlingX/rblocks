import type { PageDocument } from './create-page-document.js'
import type { NodeSnapshot } from './node-snapshot.js'
import type { NodeTarget } from './node-target.js'
import type { SchemaRegistry } from './types.js'

import { selectionAfterRemoval, siblingOf } from './node-relations.js'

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

/** Moves `nodeId` to `target` as its own undo step. */
export function moveNodeCommand(doc: Doc, nodeId: string, target: NodeTarget) {
  undoableEdit(doc, () => {
    doc.moveNodeRelativeTo(
      nodeId,
      target.nodeId,
      target.position,
      target.slotName ?? undefined,
    )
  })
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
