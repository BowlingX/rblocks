const PREFIX = '@'

export interface RefParent {
  ref: string
  /** Null when the address names a ref but no slot. */
  slot: string | null
}

/** Generated node ids are `node-<uuid>`, so a leading `@` cannot collide with one. */
export function isRefAddress(value: string): boolean {
  return value.startsWith(PREFIX)
}

export function parseRefParent(parent: string): RefParent | null {
  if (!isRefAddress(parent)) return null
  const colon = parent.indexOf(':')
  if (colon === -1) return { ref: parent.slice(1), slot: null }
  return { ref: parent.slice(1, colon), slot: parent.slice(colon + 1) || null }
}

export function resolveRefParent(
  parent: string,
  refs: ReadonlyMap<string, string>,
): string | null {
  const parsed = parseRefParent(parent)
  if (!parsed) return parent
  if (!parsed.slot) return null
  const nodeId = refs.get(parsed.ref)
  return nodeId ? `${nodeId}:${parsed.slot}` : null
}
