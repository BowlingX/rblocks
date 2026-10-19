import type { FieldConstraints } from '#registry/field-constraints.js'
import type { ComponentDescriptor } from '#registry/project-schema.js'
import type { ReferenceFieldConstraint } from '#registry/reference-fields.js'

import type { EditOp } from './ops.js'

import { fieldBagOf } from './ops.js'
import { entriesOf, idOf, scanBag } from './reference-targets.js'

export interface ReferenceIds {
  assets: Set<string>
  links: Set<string>
  /** By the collection each field takes items from. */
  items: Map<string, Set<string>>
}

export type Candidate = Pick<FieldConstraints, 'references' | 'lookups'>

/** A bag of written field values, with a descriptor that may describe it. */
export interface FieldWrite {
  bag: Record<string, unknown>
  descriptor: Candidate
}

function idsIn(value: unknown): string[] {
  return entriesOf(value).flatMap((entry) => {
    const id = idOf(entry)
    return id ? [id] : []
  })
}

/**
 * A set_props op names a node, not a type, and the document is not open yet, so every type
 * declaring that path is a candidate; over-fetching costs a lookup and the room decides.
 */
function candidatesOf(
  op: EditOp,
  components: ComponentDescriptor[],
  documentTypes: Candidate[],
): Candidate[] {
  switch (op.op) {
    case 'set_document_meta':
      return documentTypes
    case 'add_component':
      return components.filter((component) => component.type === op.type)
    case 'set_props':
      return components
    default:
      return []
  }
}

/** An op's field bag, once for every descriptor the op may address. */
export function fieldWritesOf(
  ops: EditOp[],
  components: ComponentDescriptor[],
  documentTypes: Candidate[],
) {
  return ops.flatMap((op) => {
    const bag = fieldBagOf(op)
    if (!bag) return []
    return candidatesOf(op, components, documentTypes).map((descriptor) => ({
      bag,
      descriptor,
    }))
  })
}

/** The ids the writes name, so every lookup can run before anything is written. */
export function referenceIdsOf(writes: readonly FieldWrite[]) {
  const ids: ReferenceIds = {
    assets: new Set(),
    links: new Set(),
    items: new Map(),
  }
  const into = ({ kind, collection = '' }: ReferenceFieldConstraint) => {
    if (kind !== 'item') return kind === 'asset' ? ids.assets : ids.links
    const items = ids.items.get(collection) ?? new Set<string>()
    ids.items.set(collection, items)
    return items
  }

  for (const { bag, descriptor } of writes) {
    const scan = scanBag(bag, descriptor)
    for (const target of [...scan.targets, ...scan.ambiguous.flat()]) {
      const found = into(target.constraint)
      for (const id of idsIn(target.value)) found.add(id)
    }
  }
  return ids
}
