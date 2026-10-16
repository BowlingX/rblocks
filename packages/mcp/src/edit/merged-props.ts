/** The top-level props a dotted patch rewrites, as `props` (the patch applied over the live props) holds them, with the parents each write touched. */
export function mergedProps(
  props: Record<string, unknown>,
  patch: Record<string, unknown>,
) {
  const paths = Object.keys(patch).map((path) => path.split('.'))
  const heads = new Set(
    paths.filter((path) => path.length > 1).map((path) => path[0]!),
  )
  return [...heads].map((head) => ({
    path: head,
    value: props[head],
    touched: paths
      .filter((path) => path[0] === head)
      .map((path) => path.slice(1, -1)),
  }))
}

/** Pre-existing damage off the written branch must not block a write that does not touch it. */
export function isTouchedIssue(
  touched: string[][],
  issuePath: readonly PropertyKey[],
) {
  const segments = issuePath.map(String)
  return touched.some((prefix) =>
    prefix.every(
      (segment, position) =>
        position >= segments.length || segments[position] === segment,
    ),
  )
}
