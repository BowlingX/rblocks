import type { DropPosition } from '#ui/tree'

import { NODE_TYPE_SLOT, type PageDocument, type SchemaRegistry } from '#cms'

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
  if (target.type === NODE_TYPE_SLOT) {
    if (position !== 'inside') return false
  } else if (position === 'inside' && !doc.registry[target.type]?.slots) {
    return false
  }
  return !draggedType || doc.canDropType(draggedType, target.id, position)
}
