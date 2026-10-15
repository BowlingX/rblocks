/** JSON with object keys sorted at every depth, so equal values give equal strings; arrays keep their order and keys in `omit` are dropped. */
export function canonicalJson(value: unknown, omit?: ReadonlySet<string>) {
  return JSON.stringify(value, (_key, current: unknown) => {
    if (current === null || typeof current !== 'object') return current
    if (Array.isArray(current)) return current
    const record = current as Record<string, unknown>
    return Object.fromEntries(
      Object.keys(record)
        .toSorted()
        .filter((key) => !omit?.has(key))
        .map((key) => [key, record[key]]),
    )
  })
}
