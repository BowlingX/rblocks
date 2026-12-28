import { isEqual } from 'es-toolkit'

/** `next` with the entries of `prev` that did not change, and `prev` itself when none did. */
export function reuseUnchanged<T>(
  prev: T[],
  next: T[],
  keyOf: (entry: T) => unknown,
) {
  const prevByKey = new Map(prev.map((entry) => [keyOf(entry), entry]))
  const merged = next.map((entry) => {
    const previous = prevByKey.get(keyOf(entry))
    return previous && isEqual(previous, entry) ? previous : entry
  })
  const unchanged =
    merged.length === prev.length &&
    merged.every((entry, index) => entry === prev[index])
  return unchanged ? prev : merged
}
