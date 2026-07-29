import { generateKeyBetween } from 'fractional-indexing'

/**
 * Order keys must be unique among siblings: the SQL default is `'a0'` on every
 * tree and `(parent_id, order_index)` is not unique, so duplicates tie
 * nondeterministically and degrade "drop before X" into "append last".
 *
 * Free of React and Apollo so Node callers — the MCP server — can import it.
 */

/** Appends after the highest existing sibling key. */
export function nextOrderIndex(siblingKeys: readonly string[]): string {
  return generateKeyBetween(siblingKeys.toSorted().at(-1) ?? null, null)
}

/** Appends when the bounds are equal or inverted, which duplicates produce. */
export function orderIndexBetween(
  before: string | null,
  after: string | null,
): string {
  if (before !== null && after !== null && before >= after) {
    return generateKeyBetween(before, null)
  }
  return generateKeyBetween(before, after)
}
