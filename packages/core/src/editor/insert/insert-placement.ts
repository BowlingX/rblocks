import type { PageDocument, SchemaRegistry } from '#cms'
import type { NodeTarget } from '#cms/document.js'

type Doc = PageDocument<SchemaRegistry>

type Reachable = ReadonlySet<string> | null

function insertableAt(doc: Doc, target: NodeTarget, reachable: Reachable) {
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
  target: NodeTarget,
  reachable: Reachable,
) {
  const fits = insertableAt(doc, target, reachable)
  return Object.keys(doc.registry).filter((type) => fits(type))
}

export function canInsertAnyAt(
  doc: Doc,
  target: NodeTarget,
  reachable: Reachable,
) {
  const fits = insertableAt(doc, target, reachable)
  return Object.keys(doc.registry).some((type) => fits(type))
}
