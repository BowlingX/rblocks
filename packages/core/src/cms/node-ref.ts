const PREFIX = '@'

export interface RefAddress {
  ref: string
  /** Null when the address names a ref but no slot. */
  slot: string | null
}

/** Generated node ids are `node-<uuid>`, so a leading `@` cannot collide with one. */
export function isRefAddress(value: string): boolean {
  return value.startsWith(PREFIX)
}

export function parseRefAddress(value: string): RefAddress | null {
  if (!isRefAddress(value)) return null
  const colon = value.indexOf(':')
  if (colon === -1) return { ref: value.slice(1), slot: null }
  return { ref: value.slice(1, colon), slot: value.slice(colon + 1) || null }
}
