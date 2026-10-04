/** Whether `value` is an object whose `keys` all hold strings. */
export function hasStringFields<K extends string>(
  value: unknown,
  keys: readonly K[],
): value is Record<K, string> {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  for (const key of keys) {
    if (typeof record[key] !== 'string') return false
  }
  return true
}
