type SubpathMap = Record<string, Record<string, string> | undefined>

export interface PackageJson {
  imports?: SubpathMap
  exports?: SubpathMap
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

function resolveSubpath(map: SubpathMap | undefined, specifier: string) {
  let best: PatternFill | null = null
  let resolved: string | null = null
  for (const [pattern, conditions] of Object.entries(map ?? {})) {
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

/** Resolves a `#` specifier against a package's `imports` the way Node does, which the nft tracer does not. */
export function resolveHashSpecifier(pkg: PackageJson, specifier: string) {
  return resolveSubpath(pkg.imports, specifier)
}

/** Resolves a subpath such as `./internal/utils/lru-map.js` against a package's `exports` the way Node does; the nft tracer misreads patterns with a suffix. */
export function resolveExportSubpath(pkg: PackageJson, subpath: string) {
  return resolveSubpath(pkg.exports, subpath)
}

const WORKSPACE_SUBPATH_RE = /^(@rblocks\/[^/]+)\/(.+)$/u

/** The package and export subpath of a workspace import such as `@rblocks/core/internal/utils/lru-map.js`; null for any other specifier. */
export function workspaceSubpath(specifier: string) {
  const match = WORKSPACE_SUBPATH_RE.exec(specifier)
  return match ? { name: match[1]!, subpath: `./${match[2]!}` } : null
}
