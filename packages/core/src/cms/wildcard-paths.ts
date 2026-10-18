export function pathKey(path: string[]) {
  return path.join('.')
}

export function matchesWildcardPath(concrete: string[], wildcard: string[]) {
  if (concrete.length !== wildcard.length) return false
  for (let i = 0; i < wildcard.length; i++) {
    if (wildcard[i] !== '*' && wildcard[i] !== concrete[i]) return false
  }
  return true
}

export function withIndicesOf(wildcard: string[], concrete: string[]) {
  return wildcard.map((segment, i) =>
    segment === '*' ? (concrete[i] ?? segment) : segment,
  )
}

export function expandWildcardPaths(
  obj: Record<string, unknown>,
  path: string[],
) {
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
          walk(current[i], segments.with(index, String(i)), index + 1)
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
