import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { serializeWithFragments } from '@rblocks/core/yjs'
import { set } from 'es-toolkit/compat'

export interface MergedProp {
  path: string
  value: unknown
  /** Containers the patch addressed, relative to the prop. An issue on another branch predates this write. */
  touched: string[][]
}

/**
 * The props a dot-path patch would produce. Uses the same `set` as
 * `setNodeField`, so what is checked is what would be stored — down to which
 * missing containers grow as arrays.
 */
export function mergedProps(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  patch: Record<string, unknown>,
): MergedProp[] {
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
      set(draft, segments, value)
      touched.push(segments.slice(1, -1))
    }
    return { path: head, value: draft[head], touched }
  })
}

/**
 * Whether an issue sits on the branch the patch wrote. Anything else is
 * pre-existing damage, which must not block a write that does not touch it.
 */
export function isTouchedIssue(
  touched: string[][],
  issuePath: readonly PropertyKey[],
): boolean {
  const segments = issuePath.map(String)
  return touched.some((prefix) =>
    prefix.every(
      (segment, position) =>
        position >= segments.length || segments[position] === segment,
    ),
  )
}
