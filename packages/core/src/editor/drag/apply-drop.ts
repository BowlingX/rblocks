import type { PageDocument, SchemaRegistry } from '#cms'

import type { InsertTarget } from '../store.js'

import { insertComponent } from '../insert/insert-placement.js'

export interface DropPayload {
  componentType: string
  symbolRefId: string
  symbolName: string | undefined
  draggedNodeId: string | null
}

export function applyDrop(
  doc: PageDocument<SchemaRegistry>,
  target: InsertTarget,
  payload: DropPayload,
) {
  const slotName = target.slotName ?? undefined

  if (payload.componentType) {
    insertComponent(doc, payload.componentType, target)
    return
  }

  if (payload.symbolRefId) {
    doc.addSymbolRefRelativeTo(
      target.nodeId,
      target.position,
      payload.symbolRefId,
      payload.symbolName,
      slotName,
    )
    return
  }

  if (payload.draggedNodeId) {
    doc.moveNodeRelativeTo(
      payload.draggedNodeId,
      target.nodeId,
      target.position,
      slotName,
    )
  }
}
