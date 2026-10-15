import { parseIndexSegment } from '@rblocks/core/internal/utils/index-segment.js'

type ListAppends = Map<string, { length: number; indices: Set<number> }>

function recordAppend(
  appends: ListAppends,
  prefix: string,
  length: number,
  index: number,
) {
  if (index < length) return
  const entry = appends.get(prefix) ?? { length, indices: new Set() }
  entry.indices.add(index)
  appends.set(prefix, entry)
}

/** True when `segment` names a list item by anything but an index; records indices past a list's end. */
function misaddresses(
  current: unknown,
  segment: string,
  prefix: string,
  appends: ListAppends,
) {
  const index = parseIndexSegment(segment)
  const isList = Array.isArray(current)
  if (index === undefined) return isList
  if (isList || current == null) {
    recordAppend(
      appends,
      prefix,
      isList ? (current as unknown[]).length : 0,
      index,
    )
  }
  return false
}

/** The list `path` addresses by name, if any. */
function walkPath(root: unknown, path: string, appends: ListAppends) {
  let current = root
  const segments = path.split('.')
  for (const [position, segment] of segments.entries()) {
    const prefix = segments.slice(0, position).join('.')
    if (misaddresses(current, segment, prefix, appends)) return prefix
    current = (current as Record<string, unknown> | null)?.[segment]
  }
  return null
}

/** `set` pads a list up to any index it is given, so new items must continue it without a gap. */
export function indexBoundProblems(root: unknown, paths: readonly string[]) {
  const appends: ListAppends = new Map()
  const misaddressed = new Set<string>()
  for (const path of paths) {
    const list = walkPath(root, path, appends)
    if (list !== null) misaddressed.add(list)
  }
  const problems = [...misaddressed].map(
    (prefix) => `"${prefix}" is a list; address its items by index`,
  )
  for (const [prefix, { length, indices }] of appends) {
    if (Math.max(...indices) >= length + indices.size) {
      problems.push(
        `"${prefix}" holds ${length} item(s); new items continue at index ${length} without gaps`,
      )
    }
  }
  return problems
}
