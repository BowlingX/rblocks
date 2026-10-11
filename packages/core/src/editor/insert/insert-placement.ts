import type { PageDocument, SchemaRegistry } from '#cms'

import type { InsertTarget } from '../store.js'

type Doc = PageDocument<SchemaRegistry>

type FallbackPosition = 'after' | 'inside'

function fallbackTarget(
  doc: Doc,
  type: string,
  nodeId: string,
  position: FallbackPosition,
) {
  if (position === 'after') {
    return doc.canDropType(type, nodeId, 'after') ? nodeId : undefined
  }
  return doc
    .getChildren(nodeId)
    .find((slotId) => doc.canDropType(type, slotId, 'inside'))
}

/**
 * Where `type` lands for `nodeId`, trying `order` in turn (inside means its
 * first slot that takes the type); the document root when nothing is targeted.
 */
export function placementFor(
  doc: Doc,
  type: string,
  nodeId: string | null,
  order: readonly FallbackPosition[],
): InsertTarget | null {
  if (!nodeId) {
    return doc.canDropType(type, 'root', 'inside')
      ? { nodeId: 'root', position: 'inside' }
      : null
  }
  for (const position of order) {
    const target = fallbackTarget(doc, type, nodeId, position)
    if (target) return { nodeId: target, position }
  }
  return null
}

type Reachable = ReadonlySet<string> | null

function insertableAt(doc: Doc, target: InsertTarget, reachable: Reachable) {
  return (type: string) =>
    (!reachable || reachable.has(type)) &&
    doc.canDropType(
      type,
      target.nodeId,
      target.position,
      target.slotName ?? undefined,
    )
}

/** Component types of `doc` that fit `target`, limited to `reachable` when given. */
export function typesInsertableAt(
  doc: Doc,
  target: InsertTarget,
  reachable: Reachable,
) {
  const fits = insertableAt(doc, target, reachable)
  return Object.keys(doc.registry).filter((type) => fits(type))
}

export function canInsertAnyAt(
  doc: Doc,
  target: InsertTarget,
  reachable: Reachable,
) {
  const fits = insertableAt(doc, target, reachable)
  return Object.keys(doc.registry).some((type) => fits(type))
}

export function insertComponent(doc: Doc, type: string, target: InsertTarget) {
  return doc.addNodeRelativeTo(
    target.nodeId,
    target.position,
    type,
    undefined,
    target.slotName ?? undefined,
  )
}
