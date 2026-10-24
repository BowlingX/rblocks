/** Wraps `parse` so each object is parsed once, for wire values that are replaced rather than mutated on change. A non-object yields null. */
export function parseOncePerObject<T extends object>(
  parse: (value: object) => T | null,
) {
  const parsed = new WeakMap<object, T | null>()
  return (value: unknown): T | null => {
    if (typeof value !== 'object' || value === null) return null
    const cached = parsed.get(value)
    if (cached !== undefined) return cached
    const result = parse(value)
    parsed.set(value, result)
    return result
  }
}
