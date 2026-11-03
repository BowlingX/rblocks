import type { PageDocument, SchemaRegistry } from '#cms'

import {
  type NodeTarget,
  insertNodeCommand,
  moveNodeCommand,
  undoableEdit,
} from '#cms/document.js'

export interface DropPayload {
  componentType: string
  symbolRefId: string
  symbolName: string | undefined
  draggedNodeId: string | null
}

export function applyDrop(
  doc: PageDocument<SchemaRegistry>,
  target: NodeTarget,
  payload: DropPayload,
) {
  if (payload.componentType) {
    insertNodeCommand(doc, payload.componentType, target)
  } else if (payload.symbolRefId) {
    const { symbolRefId, symbolName } = payload
    undoableEdit(doc, () =>
      doc.addSymbolRefRelativeTo(
        target.nodeId,
        target.position,
        symbolRefId,
        symbolName,
        target.slotName ?? undefined,
      ),
    )
  } else if (payload.draggedNodeId) {
    moveNodeCommand(doc, payload.draggedNodeId, target)
  }
}
