const INDEX_SEGMENT = /^\d+$/u

interface ListWrites {
  length: number
  indices: Set<number>
}

function listWritesOf(root: unknown, paths: readonly string[]) {
  const lists = new Map<string, ListWrites>()
  const misaddressed = new Set<string>()
  const record = (prefix: string, length: number, index: number) => {
    const entry = lists.get(prefix) ?? { length, indices: new Set<number>() }
    entry.indices.add(index)
    lists.set(prefix, entry)
  }

  for (const path of paths) {
    let current = root
    const segments = path.split('.')
    for (const [position, segment] of segments.entries()) {
      const prefix = segments.slice(0, position).join('.')
      const isIndex = INDEX_SEGMENT.test(segment)
      if (Array.isArray(current)) {
        if (!isIndex) {
          misaddressed.add(prefix)
          break
        }
        record(prefix, current.length, Number(segment))
      } else if (current == null && isIndex) {
        record(prefix, 0, Number(segment))
      }
      current = (current as Record<string, unknown> | null)?.[segment]
    }
  }
  return { lists, misaddressed }
}

/** `set` pads a list up to any index it is given, so new items must continue it without a gap. */
export function indexBoundProblems(root: unknown, paths: readonly string[]) {
  const { lists, misaddressed } = listWritesOf(root, paths)
  const problems = [...misaddressed].map(
    (prefix) => `"${prefix}" is a list; address its items by index`,
  )
  for (const [prefix, { length, indices }] of lists) {
    const added = [...indices].filter((index) => index >= length)
    if (added.length > 0 && Math.max(...added) >= length + added.length) {
      problems.push(
        `"${prefix}" holds ${length} item(s); new items continue at index ${length} without gaps`,
      )
    }
  }
  return problems
}
