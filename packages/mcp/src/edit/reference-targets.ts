import { matchesWildcardPath } from '@rblocks/core/cms'
import { isDescriptorInScope } from '@rblocks/core/cms/external-data'
import { AUTHORED_ASSET_KEYS } from '@rblocks/core/fields'
import { set } from 'es-toolkit/compat'

import type { FieldConstraints } from '../registry/field-constraints.js'
import type { ReferenceFieldConstraint } from '../registry/reference-fields.js'

import { fieldTargets, replacerAt } from './value-paths.js'

export interface ReferenceTarget {
  /** Concrete path of the reference field, for the problem message. */
  path: string
  value: unknown
  constraint: ReferenceFieldConstraint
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
    const rest = written.slice(declared.length)
    const inside =
      constraint.multiple && /^\d+$/u.test(rest[0] ?? '') ? rest[1] : rest[0]
    if (inside && AUTHORED_SUBPATHS[constraint.kind].includes(inside)) return []
    return [{ path, referencePath: prefix.join('.'), constraint }]
  })
}

/**
 * A write may also address a field INSIDE the stored reference (`image.id`), which builds half
 * a reference and is refused; the authored keys are the exception.
 */
export function scanReferences(
  descriptor: Pick<FieldConstraints, 'references'> | undefined,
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

export function idOf(entry: unknown): string | null {
  if (typeof entry === 'string') return entry.trim() || null
  if (typeof entry !== 'object' || entry === null) return null
  const id = (entry as Record<string, unknown>)['id']
  return typeof id === 'string' && id.trim() ? id.trim() : null
}

export function entriesOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [value]
}

/** The props the bag describes, so a union branch can be read the way core reads it. */
function propsFrom(bag: Record<string, unknown>): Record<string, unknown> {
  const props: Record<string, unknown> = {}
  for (const [path, value] of Object.entries(bag)) {
    set(props, path.split('.'), value)
  }
  return props
}

/** Union options share the path they sit at, so one write can match two fields of different kinds. */
function narrowToBranch(
  targets: ReferenceTarget[],
  props: Record<string, unknown>,
): { targets: ReferenceTarget[]; ambiguous: ReferenceTarget[][] } {
  const byPath = new Map<string, ReferenceTarget[]>()
  for (const target of targets) {
    byPath.set(target.path, [...(byPath.get(target.path) ?? []), target])
  }

  const resolved: ReferenceTarget[] = []
  const ambiguous: ReferenceTarget[][] = []

  for (const group of byPath.values()) {
    if (group.length === 1) {
      resolved.push(group[0]!)
      continue
    }
    const inScope = group.filter((target) =>
      isDescriptorInScope(props, {
        path: target.constraint.path.split('.'),
        scope: target.constraint.scope,
      }),
    )
    if (inScope.length === 1) resolved.push(inScope[0]!)
    else ambiguous.push(group)
  }
  return { targets: resolved, ambiguous }
}

export interface BagScan extends ReferenceScan {
  ambiguous: ReferenceTarget[][]
}

export function scanBag(
  bag: Record<string, unknown>,
  descriptor: Pick<FieldConstraints, 'references'> | undefined,
): BagScan {
  const scans = Object.keys(bag).map((path) =>
    scanReferences(descriptor, path, bag[path], (next) => {
      bag[path] = next
    }),
  )
  const narrowed = narrowToBranch(
    scans.flatMap((scan) => scan.targets),
    propsFrom(bag),
  )
  return {
    targets: narrowed.targets,
    ambiguous: narrowed.ambiguous,
    inside: scans.flatMap((scan) => scan.inside),
  }
}
