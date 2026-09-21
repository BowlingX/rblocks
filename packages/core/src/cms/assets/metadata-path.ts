/** The value at a dot path of nested asset metadata, read through own properties of plain objects only. */
export function metadataValueAt(metadata: unknown, path: string) {
  let current = metadata
  for (const segment of path.split('.')) {
    if (
      typeof current !== 'object' ||
      current === null ||
      Array.isArray(current) ||
      !Object.hasOwn(current, segment)
    ) {
      return
    }
    current = (current as Record<string, unknown>)[segment]
  }
  return current
}
