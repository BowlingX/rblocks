import { generateKeyBetween } from 'fractional-indexing'

/**
 * Order keys should be unique among siblings: `(parent_id, order_index)` is not
 * unique, and the server places a key a sibling holds already right after that
 * sibling.
 *
 * Free of React and Apollo so Node callers (the MCP server) can import it.
 */

/** Appends after the highest existing sibling key. */
export function nextOrderIndex(siblingKeys: readonly string[]) {
  return generateKeyBetween(siblingKeys.toSorted().at(-1) ?? null, null)
}

/** Directly after `key`, before the nearest strictly greater sibling. */
export function orderIndexAfter(siblingKeys: readonly string[], key: string) {
  const upper = siblingKeys.toSorted().find((sibling) => sibling > key)
  return orderIndexBetween(key, upper ?? null)
}

/** Appends when the bounds are equal or inverted, which duplicates produce. */
export function orderIndexBetween(before: string | null, after: string | null) {
  if (before !== null && after !== null && before >= after) {
    return generateKeyBetween(before, null)
  }
  return generateKeyBetween(before, after)
}
