import type { DropPosition } from '#ui/tree'

import { NODE_TYPE_SLOT, type PageDocument, type SchemaRegistry } from '#cms'
import { canDropInside } from '#editor/node-keys/node-relations.js'

type DropPolicyDoc = Pick<
  PageDocument<SchemaRegistry>,
  'registry' | 'canDropType'
>

export function canDropOnNode(
  doc: DropPolicyDoc,
  target: { id: string; type: string },
  position: DropPosition,
  draggedType: string | null | undefined,
) {
  const isSlot = target.type === NODE_TYPE_SLOT
  if (isSlot && position !== 'inside') return false
  if (!isSlot && position === 'inside') {
    return canDropInside(doc, target, draggedType)
  }
  return !draggedType || doc.canDropType(draggedType, target.id, position)
}
