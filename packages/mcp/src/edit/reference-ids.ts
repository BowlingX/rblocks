import type { FieldConstraints } from '#registry/field-constraints.js'
import type { ComponentDescriptor } from '#registry/project-schema.js'

import type { EditOp } from './ops.js'

import { fieldBagOf } from './ops.js'
import { entriesOf, idOf, scanBag } from './reference-targets.js'

export interface ReferenceIds {
  assets: string[]
  links: string[]
}

export type Candidate = Pick<FieldConstraints, 'references' | 'lookups'>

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

/** What `scan` finds in an op's field bag, for every descriptor the op may address. */
export function opTargets<T>(
  op: EditOp,
  components: ComponentDescriptor[],
  documentTypes: Candidate[],
  scan: (bag: Record<string, unknown>, descriptor: Candidate) => T[],
) {
  const bag = fieldBagOf(op)
  if (!bag) return []
  return candidatesOf(op, components, documentTypes).flatMap((descriptor) =>
    scan(bag, descriptor),
  )
}

/** The ids a batch names, so both lookups can run before the room opens. */
export function referenceIdsOf(
  ops: EditOp[],
  components: ComponentDescriptor[],
  documentTypes: Candidate[],
): ReferenceIds {
  const assets = new Set<string>()
  const links = new Set<string>()

  for (const target of ops.flatMap((op) =>
    opTargets(op, components, documentTypes, (bag, descriptor) => {
      const scan = scanBag(bag, descriptor)
      return [...scan.targets, ...scan.ambiguous.flat()]
    }),
  )) {
    const into = target.constraint.kind === 'asset' ? assets : links
    for (const id of idsIn(target.value)) into.add(id)
  }
  return { assets: [...assets], links: [...links] }
}
