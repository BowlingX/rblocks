import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { setPath } from '@rblocks/core/utils/set-path'
import { serializeWithFragments } from '@rblocks/core/yjs'

/** Uses the same `setPath` as `setNodeField`, so what is checked is exactly what would be stored. */
export function mergedProps(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  patch: Record<string, unknown>,
) {
  const heads = new Set(
    Object.keys(patch)
      .filter((path) => path.includes('.'))
      .map((path) => path.split('.')[0]!),
  )
  if (heads.size === 0) return []

  const props = doc.getNodeProps(nodeId) as Record<string, unknown> | null
  if (!props) return []

  return [...heads].map((head) => {
    const draft: Record<string, unknown> = {
      [head]: serializeWithFragments(props[head]),
    }
    const touched: string[][] = []

    for (const [path, value] of Object.entries(patch)) {
      const segments = path.split('.')
      if (segments[0] !== head) continue
      setPath(draft, segments, value)
      touched.push(segments.slice(1, -1))
    }
    return { path: head, value: draft[head], touched }
  })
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
