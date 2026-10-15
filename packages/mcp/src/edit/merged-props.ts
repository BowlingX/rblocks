import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { hasPrototypeKey } from '@rblocks/core/schema/meta'
import { serializeWithFragments } from '@rblocks/core/yjs'
import { set } from 'es-toolkit/compat'

/** Uses the same `set` as `setNodeField`, so what is checked is exactly what would be stored. */
export function mergedProps(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  patch: Record<string, unknown>,
) {
  const entries = Object.entries(patch).filter(
    ([path]) => !hasPrototypeKey(path),
  )
  const heads = new Set(
    entries
      .map(([path]) => path)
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

    for (const [path, value] of entries) {
      const segments = path.split('.')
      if (segments[0] !== head) continue
      set(draft, segments, value)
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
