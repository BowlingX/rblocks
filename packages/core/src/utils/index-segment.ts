const INDEX_SEGMENT = /^\d+$/u

export function isIndexSegment(segment: string) {
  return INDEX_SEGMENT.test(segment)
}

/** Parses a path segment as an array index; undefined unless it is a plain non-negative integer. */
export function parseIndexSegment(segment: string) {
  return INDEX_SEGMENT.test(segment) ? Number(segment) : undefined
}
