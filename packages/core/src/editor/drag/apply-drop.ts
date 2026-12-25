import type { PageDocument, SchemaRegistry } from '#cms'

import {
  type NodeTarget,
  insertNodeCommand,
  insertSymbolCommand,
  moveNodeCommand,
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
    const { symbolRefId: symbolId, symbolName: name } = payload
    insertSymbolCommand(doc, { symbolId, name }, target)
  } else if (payload.draggedNodeId) {
    moveNodeCommand(doc, payload.draggedNodeId, target)
  }
}
