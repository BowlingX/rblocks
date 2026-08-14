import { matchesWildcardPath } from '@rblocks/core/cms'
import { AUTHORED_ASSET_KEYS } from '@rblocks/core/fields'

import type { ComponentDescriptor } from '../registry/project-schema.js'
import type { ReferenceFieldConstraint } from '../registry/reference-fields.js'

import { fieldTargets, replacerAt } from './value-paths.js'

export interface ReferenceTarget {
  /** Concrete path of the reference field, for the problem message. */
  path: string
  value: unknown
  constraint: ReferenceFieldConstraint
  /** Writes the built reference back where the value came from. */
  replace: (next: unknown) => void
}

export interface ReferenceInsideWrite {
  /** The path as written. */
  path: string
  /** Concrete path of the reference it addressed a field inside of. */
  referencePath: string
  constraint: ReferenceFieldConstraint
}

export interface ReferenceScan {
  targets: ReferenceTarget[]
  inside: ReferenceInsideWrite[]
}

const AUTHORED_SUBPATHS: Record<ReferenceFieldConstraint['kind'], string[]> = {
  asset: [...AUTHORED_ASSET_KEYS],
  link: [],
}

function insideWrites(
  constraints: readonly ReferenceFieldConstraint[],
  path: string,
) {
  const written = path.split('.')
  return constraints.flatMap((constraint) => {
    const declared = constraint.path.split('.')
    if (declared.length >= written.length) return []
    const prefix = written.slice(0, declared.length)
    if (!matchesWildcardPath(prefix, declared)) return []
    // A list reference has the entry index before the key.
    const rest = written.slice(declared.length)
    const inside =
      constraint.multiple && /^\d+$/u.test(rest[0] ?? '') ? rest[1] : rest[0]
    if (inside && AUTHORED_SUBPATHS[constraint.kind].includes(inside)) return []
    return [{ path, referencePath: prefix.join('.'), constraint }]
  })
}

/**
 * Beyond matching declared paths, a write may address a field INSIDE the
 * stored reference (`image.id`), which builds half a reference and is refused.
 * The authored keys are the exception.
 */
export function scanReferences(
  descriptor: ComponentDescriptor | undefined,
  path: string,
  value: unknown,
  replace: (next: unknown) => void,
) {
  const constraints = descriptor?.references ?? []

  const targets = fieldTargets(constraints, path, value).flatMap((target) => {
    const write =
      target.segments.length === 0
        ? replace
        : replacerAt(value, target.segments)
    if (!write) return []
    return [
      {
        path: target.path,
        value: target.value,
        constraint: target.constraint,
        replace: write,
      },
    ]
  })

  return { targets, inside: insideWrites(constraints, path) }
}
