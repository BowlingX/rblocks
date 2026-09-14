import type { StaticDocument } from '@rblocks/core/cms/static'

import { LRUMap } from '@rblocks/core/internal/utils/lru-map.js'
import { createHash } from 'node:crypto'

const TTL_MS = 60_000

interface Entry {
  expiresAt: number
  value: Promise<StaticDocument>
}

const entries = new LRUMap<string, Entry>(32)

/** Scopes the memo to one token, so a snapshot never crosses users. */
export function snapshotScopeOf(token: string) {
  return createHash('sha256').update(token).digest('base64url')
}

/** preview_component validates by building; the app asks for the same snapshot moments later and gets that build. */
export function memoizedSnapshot(
  scope: string,
  args: unknown,
  build: () => Promise<StaticDocument>,
  now = Date.now(),
) {
  const key = `${scope}:${JSON.stringify(args)}`
  const hit = entries.get(key)
  if (hit && hit.expiresAt > now) return hit.value
  const value = build()
  entries.set(key, { expiresAt: now + TTL_MS, value })
  value.catch(() => {
    if (entries.get(key)?.value === value) entries.delete(key)
  })
  return value
}
