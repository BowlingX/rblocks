import {
  AUTHORED_ASSET_KEYS,
  isAssetValue,
  isItemReference,
  isLinkValue,
} from '@rblocks/core/fields'
import { isIndexSegment } from '@rblocks/core/internal/utils/index-segment.js'
import { setPath } from '@rblocks/core/utils/set-path'
import { serializeWithFragments } from '@rblocks/core/yjs'

import type { FieldConstraints } from '#registry/field-constraints.js'
import type { ReferenceFieldConstraint } from '#registry/reference-fields.js'

import {
  branchTargets,
  inWrittenBranch,
  replacerAt,
  writeBelowField,
} from './value-paths.js'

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
  item: [],
}

const MARKER_CHECKS: Record<
  ReferenceFieldConstraint['kind'],
  (value: unknown) => boolean
> = {
  asset: isAssetValue,
  link: isLinkValue,
  item: isItemReference,
}

/** True for a stored reference of any kind, as opposed to an authored object. */
export const isReferenceMarker = (value: unknown) =>
  Object.values(MARKER_CHECKS).some((isMarker) => isMarker(value))

function insideWrites(
  constraints: readonly ReferenceFieldConstraint[],
  path: string,
  props: Record<string, unknown>,
) {
  return constraints.flatMap((constraint) => {
    const below = writeBelowField(constraint.path, path)
    if (!below) return []
    const { fieldPath, rest } = below
    if (!inWrittenBranch(props, { constraint, path: fieldPath })) return []
    const inside =
      constraint.multiple && isIndexSegment(rest[0] ?? '') ? rest[1] : rest[0]
    if (inside && AUTHORED_SUBPATHS[constraint.kind].includes(inside)) return []
    return [{ path, referencePath: fieldPath, constraint }]
  })
}

/**
 * A write may also address a field INSIDE the stored reference (`image.id`), which builds half
 * a reference and is refused; the authored keys are the exception. Only fields in the union
 * branch `props` takes count.
 */
export function scanReferences(
  descriptor: Pick<FieldConstraints, 'references'> | undefined,
  path: string,
  value: unknown,
  replace: (next: unknown) => void,
  props: Record<string, unknown>,
) {
  const constraints = descriptor?.references ?? []

  const targets = branchTargets(constraints, path, value, props).flatMap(
    (target) => {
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
    },
  )

  return { targets, inside: insideWrites(constraints, path, props) }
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

/** The props the bag describes, over the props it touches on the node (`current`), so a union branch can be read the way core reads it. */
export function propsFrom(
  bag: Record<string, unknown>,
  current?: unknown,
): Record<string, unknown> {
  const props: Record<string, unknown> = {}
  if (current) {
    for (const path of Object.keys(bag)) {
      const head = path.split('.')[0]!
      if (path === head || head in bag || head in props) continue
      props[head] = serializeWithFragments(Reflect.get(current, head))
    }
  }
  for (const [path, value] of Object.entries(bag)) {
    setPath(props, path.split('.'), value)
  }
  return props
}

/** Union options share the path they sit at, so one write can match two fields of different kinds. */
function splitAmbiguous(targets: ReferenceTarget[]) {
  const groups = [...Map.groupBy(targets, (target) => target.path).values()]
  return {
    targets: groups.filter((group) => group.length === 1).flat(),
    ambiguous: groups.filter((group) => group.length > 1),
  }
}

export interface BagScan extends ReferenceScan {
  ambiguous: ReferenceTarget[][]
}

export function scanBag(
  bag: Record<string, unknown>,
  descriptor: Pick<FieldConstraints, 'references'> | undefined,
  props = propsFrom(bag),
): BagScan {
  const scans = Object.keys(bag).map((path) =>
    scanReferences(
      descriptor,
      path,
      bag[path],
      (next) => {
        bag[path] = next
      },
      props,
    ),
  )
  return {
    ...splitAmbiguous(scans.flatMap((scan) => scan.targets)),
    inside: scans.flatMap((scan) => scan.inside),
  }
}
