/** JSON with object keys sorted at every depth, so equal values give equal strings; arrays keep their order and keys in `omit` are dropped. */
export function canonicalJson(value: unknown, omit?: ReadonlySet<string>) {
  return JSON.stringify(value, (_key, current: unknown) => {
    if (current === null || typeof current !== 'object') return current
    if (Array.isArray(current)) return current
    const record = current as Record<string, unknown>
    const sorted: Record<string, unknown> = {}
    for (const key of Object.keys(record).toSorted()) {
      if (!omit?.has(key)) sorted[key] = record[key]
    }
    return sorted
  })
}
