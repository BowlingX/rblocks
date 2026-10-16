const INDEX_SEGMENT = /^(?:0|[1-9]\d*)$/u

/** How far past a list's end one write may reach; the entries in between are stored too. */
export const MAX_INDEX_GAP = 1_000

export function isIndexSegment(segment: string) {
  return INDEX_SEGMENT.test(segment)
}

/** Parses a path segment as an array index; undefined unless it is a canonical non-negative integer such as `0` or `12`. */
export function parseIndexSegment(segment: string) {
  return INDEX_SEGMENT.test(segment) ? Number(segment) : undefined
}
