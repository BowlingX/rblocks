export const MAX_SYMBOL_OCCURRENCES = 2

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
