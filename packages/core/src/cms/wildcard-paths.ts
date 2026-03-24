export function pathKey(path: string[]): string {
  return path.join('.')
}

export function matchesWildcardPath(
  concrete: string[],
  wildcard: string[],
): boolean {
  if (concrete.length !== wildcard.length) return false
  for (let i = 0; i < wildcard.length; i++) {
    if (wildcard[i] !== '*' && wildcard[i] !== concrete[i]) return false
  }
  return true
}

export function expandWildcardPaths(
  obj: Record<string, unknown>,
  path: string[],
): string[][] {
  if (!path.includes('*')) return [path]

  const results: string[][] = []

  function walk(current: unknown, segments: string[], index: number) {
    if (index === segments.length) {
      if (current != null) {
        results.push(segments.slice())
      }
      return
    }
    const segment = segments[index]
    if (segment == null) return
    if (segment === '*') {
      if (Array.isArray(current)) {
        for (let i = 0; i < current.length; i++) {
          const expanded = [...segments]
          expanded[index] = String(i)
          walk(current[i], expanded, index + 1)
        }
      }
    } else {
      const next =
        current != null && typeof current === 'object'
          ? (current as Record<string, unknown>)[segment]
          : undefined
      walk(next, segments, index + 1)
    }
  }

  walk(obj, [...path], 0)
  return results
}
