import { createHash } from 'node:crypto'

/**
 * Deterministic JSON stringifier: object keys are sorted recursively so that
 * two structurally equal values produce the same string regardless of
 * insertion order. Arrays preserve order (they're sequences, not bags).
 */
function canonicalJson(value: unknown): string {
  return JSON.stringify(value, replacer)
}

/**
 * sha256 hex digest of `canonicalJson(value)`. Used to detect semantic no-op
 * persistence writes so we don't queue spurious publish_content ops.
 */
export function contentHash(value: unknown): string {
  return createHash('sha256').update(canonicalJson(value)).digest('hex')
}

function replacer(_key: string, val: unknown): unknown {
  if (val === null || typeof val !== 'object') return val
  if (Array.isArray(val)) return val
  const sorted: Record<string, unknown> = {}
  for (const k of Object.keys(val as Record<string, unknown>).toSorted()) {
    sorted[k] = (val as Record<string, unknown>)[k]
  }
  return sorted
}
