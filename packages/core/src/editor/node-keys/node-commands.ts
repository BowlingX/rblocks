import type { PageDocument, SchemaRegistry } from '#cms'
import type { RelativePosition } from '#cms/document/page-document-placement.js'

import { selectionAfterRemoval } from './node-relations.js'

type Doc = PageDocument<SchemaRegistry>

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

export function duplicateNodeCommand(doc: Doc, nodeId: string) {
  return undoableEdit(doc, () => doc.duplicateNode(nodeId))
}

export function moveNodeCommand(
  doc: Doc,
  nodeId: string,
  targetId: string,
  position: RelativePosition,
  slotName?: string,
) {
  return undoableEdit(doc, () => {
    doc.moveNodeRelativeTo(nodeId, targetId, position, slotName)
    return nodeId
  })
}
