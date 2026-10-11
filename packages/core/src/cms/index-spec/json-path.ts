import type { FieldPathBranch } from '#schema/field-paths.js'

function filtersAt(branches: readonly FieldPathBranch[], depth: number) {
  return branches
    .filter((branch) => branch.path.length === depth)
    .map(({ key, values }) => {
      const tests = values.map(
        (value) => `@.${JSON.stringify(key)} == ${JSON.stringify(value)}`,
      )
      return ` ? (${tests.join(' || ')})`
    })
    .join('')
}

/**
 * Lax JSONPath for a field path: keys quoted, `*` as `[*]`, and a filter on
 * every discriminated union container selecting the branch the path lies in.
 */
export function compileJsonPath(
  path: readonly string[],
  branches: readonly FieldPathBranch[],
) {
  let out = `$${filtersAt(branches, 0)}`
  for (const [index, segment] of path.entries()) {
    out += segment === '*' ? '[*]' : `.${JSON.stringify(segment)}`
    out += filtersAt(branches, index + 1)
  }
  return out
}
