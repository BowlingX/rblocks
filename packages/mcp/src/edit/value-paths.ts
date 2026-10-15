import { expandWildcardPaths, matchesWildcardPath } from '@rblocks/core/cms'
import { hasPrototypeKey } from '@rblocks/core/schema/meta'
import { get, set } from 'es-toolkit/compat'

/** Null when nothing holds that path, rather than growing a container the schema never described. */
export function replacerAt(
  root: unknown,
  segments: string[],
): ((next: unknown) => void) | null {
  const parent: unknown =
    segments.length > 1 ? get(root, segments.slice(0, -1)) : root
  if (
    segments.length === 0 ||
    hasPrototypeKey(segments) ||
    parent === null ||
    typeof parent !== 'object'
  ) {
    return null
  }
  return (next) => {
    set(root as object, segments, next)
  }
}

export interface FieldTarget<TConstraint> {
  /** Concrete path of the field, for the problem message. */
  path: string
  value: unknown
  /** Where the value sits inside the written one; empty when the write IS the field. */
  segments: string[]
  constraint: TConstraint
}

/**
 * A declared field may sit below the written path (a whole `items` array carries one per item),
 * so writes are matched against each declared path rather than looked up by exact path.
 */
export function fieldTargets<TConstraint extends { path: string }>(
  constraints: readonly TConstraint[],
  path: string,
  value: unknown,
): FieldTarget<TConstraint>[] {
  const written = path.split('.')
  const targets: FieldTarget<TConstraint>[] = []

  for (const constraint of constraints) {
    const declared = constraint.path.split('.')
    if (declared.length < written.length) continue
    if (!matchesWildcardPath(written, declared.slice(0, written.length))) {
      continue
    }

    const rest = declared.slice(written.length)
    if (rest.length === 0) {
      targets.push({ path, value, segments: [], constraint })
      continue
    }
    for (const segments of expandWildcardPaths(
      value as Record<string, unknown>,
      rest,
    )) {
      targets.push({
        path: [path, ...segments].join('.'),
        value: get(value, segments),
        segments,
        constraint,
      })
    }
  }
  return targets
}
