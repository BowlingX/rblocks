/** Indexes items by name, refusing a name registered twice. */
export function indexByName<T>(
  items: readonly T[],
  nameOf: (item: T) => string,
  kind: string,
) {
  const index = new Map<string, T>()
  for (const item of items) {
    const name = nameOf(item)
    if (index.has(name)) {
      throw new Error(`${kind} "${name}" is registered twice.`)
    }
    index.set(name, item)
  }
  return index
}

/** Entries registered under a key other than the name they carry. */
export const misfiledEntries = <T>(
  record: Readonly<Record<string, T>>,
  nameOf: (item: T) => string,
) => Object.entries(record).filter(([key, item]) => key !== nameOf(item))
