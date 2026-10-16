export const MAX_SYMBOL_OCCURRENCES = 2

/** Far above any real page; symbols that reference each other many times over grow exponentially. */
export const MAX_EXPANDED_NODES = 50_000

export function symbolCycleExceeded(
  ancestors: readonly string[],
  symbolId: string,
) {
  let count = 0
  for (const id of ancestors) {
    if (id === symbolId && ++count >= MAX_SYMBOL_OCCURRENCES) return true
  }
  return false
}
