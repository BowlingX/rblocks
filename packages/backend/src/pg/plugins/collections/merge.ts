type Data = Record<string, unknown>

/** `stored` with each field of `fields` taken from `data`, removed when `data` lacks it; stored keys the schema dropped go away. */
export function mergeFields(
  stored: Data,
  data: Data,
  fields: readonly string[],
  known: ReadonlySet<string>,
) {
  const named = new Set(fields)
  const kept = Object.entries(stored).filter(
    ([key]) => known.has(key) && !named.has(key),
  )
  const set = fields
    .filter((key) => Object.hasOwn(data, key))
    .map((key) => [key, data[key]] as const)
  return Object.fromEntries([...kept, ...set])
}

function firstIndex(seen: Map<string, number>, value: string, index: number) {
  const first = seen.get(value)
  if (first === undefined) seen.set(value, index)
  return first
}

/** Missing and repeated upsert keys, and keys whose stored item another key already matched (one in its draft, one live), at the key field of each item. */
export function keyProblems(
  holders: readonly { key: string | null; id: string | null }[],
  key: string,
) {
  const keys = new Map<string, number>()
  const items = new Map<string, number>()
  return holders.flatMap((holder, index) => {
    const path = [index, key]
    if (holder.key === null) {
      return [{ path, message: 'Needs a value: it is the upsert key' }]
    }
    const repeated = firstIndex(keys, holder.key, index)
    if (repeated !== undefined) {
      return [{ path, message: `Repeats the key of item ${repeated}` }]
    }
    const shared = holder.id && firstIndex(items, holder.id, index)
    return typeof shared === 'number'
      ? [{ path, message: `Matches the same stored item as item ${shared}` }]
      : []
  })
}
