import type { PageDocument, SchemaRegistry } from '#cms'

import type { DropTarget } from '../store.js'

export interface DropPayload {
  componentType: string
  symbolRefId: string
  symbolName: string | undefined
  draggedNodeId: string | null
}

export function applyDrop(
  doc: PageDocument<SchemaRegistry>,
  target: DropTarget,
  payload: DropPayload,
) {
  const slotName = target.slotName ?? undefined
  const isRoot = target.nodeId === 'root'

  if (payload.componentType) {
    if (isRoot) {
      doc.addNode('root', payload.componentType)
      return
    }
    doc.addNodeRelativeTo(
      target.nodeId,
      target.position,
      payload.componentType,
      undefined,
      slotName,
    )
    return
  }

  if (payload.symbolRefId) {
    if (isRoot) {
      doc.addSymbolRef('root', payload.symbolRefId, payload.symbolName)
      return
    }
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
