import type { DropPosition } from '#ui/tree'

import { NODE_TYPE_SLOT, type PageDocument, type SchemaRegistry } from '#cms'

import { typeAcceptsChildren } from '../../node-keys/node-relations.js'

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
  } else if (
    position === 'inside' &&
    !typeAcceptsChildren(doc.registry, target.type)
  ) {
    return false
  }
  return !draggedType || doc.canDropType(draggedType, target.id, position)
}
