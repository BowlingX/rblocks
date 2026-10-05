import { canonicalJson } from '@rblocks/core/utils/canonical-json'
import { createHash } from 'node:crypto'

/**
 * sha256 hex digest of `canonicalJson(value)`. Used to detect semantic no-op
 * persistence writes so we don't queue spurious publish_content ops.
 */
export function contentHash(value: unknown) {
  return createHash('sha256').update(canonicalJson(value)).digest('hex')
}
