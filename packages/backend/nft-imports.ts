export interface PackageJsonImports {
  [specifier: string]: Record<string, string> | undefined
}

export interface PackageJson {
  imports?: PackageJsonImports
}

const IMPORT_CONDITIONS = ['default', 'import', 'require', 'node']

function conditionTarget(conditions: Record<string, string> | undefined) {
  for (const condition of IMPORT_CONDITIONS) {
    const target = conditions?.[condition]
    if (target) return target
  }
  return null
}

interface PatternFill {
  /** Literal characters around the `*`; Node lets the longest of those win. */
  specificity: number
  middle: string
}

function patternFill(pattern: string, specifier: string): PatternFill | null {
  const [prefix = '', suffix] = pattern.split('*')
  if (suffix === undefined) return null
  const middle = specifier.slice(
    prefix.length,
    specifier.length - suffix.length,
  )
  return prefix + middle + suffix === specifier
    ? { specificity: prefix.length + suffix.length, middle }
    : null
}

function better(fill: PatternFill, best: PatternFill | null) {
  return !best || fill.specificity > best.specificity
}

/** Resolves a `#` specifier against a package's `imports` the way Node does, which the nft tracer does not. */
export function resolveHashSpecifier(
  pkg: PackageJson,
  specifier: string,
): string | null {
  let best: PatternFill | null = null
  let resolved: string | null = null
  for (const [pattern, conditions] of Object.entries(pkg.imports ?? {})) {
    const target = conditionTarget(conditions)
    if (!target) continue
    if (pattern === specifier) return target
    const fill = patternFill(pattern, specifier)
    if (fill && better(fill, best)) {
      best = fill
      resolved = target.replace('*', fill.middle)
    }
  }
  return resolved
}
