import type { UnionScope } from '@rblocks/core/schema/meta'

import { expandWildcardPaths, matchesWildcardPath } from '@rblocks/core/cms'
import { isDescriptorInScope } from '@rblocks/core/cms/external-data'
import { setPath } from '@rblocks/core/utils/set-path'
import { get } from 'es-toolkit/compat'

/** Null when nothing holds that path, rather than growing a container the schema never described. */
export function replacerAt(
  root: unknown,
  segments: string[],
): ((next: unknown) => void) | null {
  const parent: unknown =
    segments.length > 1 ? get(root, segments.slice(0, -1)) : root
  if (segments.length === 0 || parent === null || typeof parent !== 'object') {
    return null
  }
  return (next) => {
    setPath(root as object, segments, next)
  }
}

/** Where `path` writes strictly below the field `declaredPath` declares, if it does. */
export function writeBelowField(declaredPath: string, path: string) {
  const declared = declaredPath.split('.')
  const written = path.split('.')
  if (declared.length >= written.length) return null
  const field = written.slice(0, declared.length)
  if (!matchesWildcardPath(field, declared)) return null
  return { fieldPath: field.join('.'), rest: written.slice(declared.length) }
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
      const nested: unknown = get(value, segments)
      if (nested === undefined) continue
      targets.push({
        path: [path, ...segments].join('.'),
        value: nested,
        segments,
        constraint,
      })
    }
  }
  return targets
}

/** A write that leaves out a discriminator keeps that branch open; `path` is the concrete field path. */
export function inWrittenBranch(
  props: Record<string, unknown>,
  { constraint, path }: { constraint: UnionScope; path: string },
) {
  return isDescriptorInScope(props, constraint, path.split('.'), {
    openWhenUnset: true,
  })
}

/** `fieldTargets` limited to the fields in the union branch `props` takes. */
export function branchTargets<
  TConstraint extends UnionScope & { path: string },
>(
  constraints: readonly TConstraint[],
  path: string,
  value: unknown,
  props: Record<string, unknown>,
) {
  return fieldTargets(constraints, path, value).filter((target) =>
    inWrittenBranch(props, target),
  )
}
