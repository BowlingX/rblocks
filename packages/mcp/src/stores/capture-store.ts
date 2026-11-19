import { LRUMap } from '@rblocks/core/internal/utils/lru-map.js'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

import type { CaptureResult } from '#tools/render/target.js'

export const CAPTURE_TTL_MS = 120_000
export const CAPTURES_PER_OWNER = 8
const OWNERS = 64

export const CAPTURE_PENDING = 'pending'
export const CAPTURE_UNCLAIMED = 'unclaimed'

export const DROPPED_CAPTURE: CaptureResult = {
  error: 'newer captures took its place; call screenshot_preview again',
}

export interface CaptureOwner {
  /** Who may submit and read a capture. */
  id: string
  /** Whose captures count together: the subject, since anyone can register clients. */
  quota: string
}

/** Hands the image the app view submits to the model's read, which arrive as separate tool calls. */
export interface CaptureStore {
  open(owner: CaptureOwner): Promise<string>
  /** False for an unknown, expired or foreign id. */
  fulfil(
    owner: CaptureOwner,
    id: string,
    result: CaptureResult,
  ): Promise<boolean>
  /** Marks the capture as picked up by an app view; false for an unknown, expired or foreign id. */
  claim(owner: CaptureOwner, id: string): Promise<boolean>
  /**
   * Null for an unknown, expired or foreign id. When nothing arrived in `timeoutMs`:
   * `CAPTURE_PENDING` once a view claimed the capture, `CAPTURE_UNCLAIMED` while none has.
   */
  wait(
    owner: CaptureOwner,
    id: string,
    timeoutMs: number,
  ): Promise<
    CaptureResult | typeof CAPTURE_PENDING | typeof CAPTURE_UNCLAIMED | null
  >
}

export async function pendingAfter<T>(result: Promise<T>, timeoutMs: number) {
  const controller = new AbortController()
  try {
    return await Promise.race([
      result,
      delay<typeof CAPTURE_PENDING>(timeoutMs, CAPTURE_PENDING, {
        signal: controller.signal,
      }),
    ])
  } finally {
    controller.abort()
  }
}

interface Slot {
  owner: string
  expiresAt: number
  claimed: boolean
  result: Promise<CaptureResult>
  resolve: (result: CaptureResult) => void
}

const dropped = (slot: Slot) => slot.resolve(DROPPED_CAPTURE)

/** Keeps captures in this process, which only works while one instance serves the endpoint. */
export function createMemoryCaptureStore(
  now: () => number = Date.now,
): CaptureStore {
  const buckets = new LRUMap<string, LRUMap<string, Slot>>(OWNERS, (bucket) => {
    for (const slot of bucket.values()) dropped(slot)
  })

  function forget({ quota }: CaptureOwner, id: string) {
    const bucket = buckets.get(quota)
    bucket?.delete(id)
    if (bucket?.size === 0) buckets.delete(quota)
  }

  function slotOf(owner: CaptureOwner, id: string) {
    const slot = buckets.get(owner.quota)?.get(id)
    if (!slot || slot.owner !== owner.id) return null
    if (slot.expiresAt > now()) return slot
    forget(owner, id)
    return null
  }

  return {
    open(owner) {
      const id = randomUUID()
      const { promise, resolve } = Promise.withResolvers<CaptureResult>()
      const bucket =
        buckets.get(owner.quota) ?? new LRUMap(CAPTURES_PER_OWNER, dropped)
      bucket.set(id, {
        owner: owner.id,
        expiresAt: now() + CAPTURE_TTL_MS,
        claimed: false,
        result: promise,
        resolve,
      })
      buckets.set(owner.quota, bucket)
      return Promise.resolve(id)
    },
    fulfil(owner, id, result) {
      const slot = slotOf(owner, id)
      slot?.resolve(result)
      return Promise.resolve(slot !== null)
    },
    claim(owner, id) {
      const slot = slotOf(owner, id)
      if (slot) slot.claimed = true
      return Promise.resolve(slot !== null)
    },
    async wait(owner, id, timeoutMs) {
      const slot = slotOf(owner, id)
      if (!slot) return null
      const result = await pendingAfter(slot.result, timeoutMs)
      if (result === CAPTURE_PENDING) {
        return slot.claimed ? CAPTURE_PENDING : CAPTURE_UNCLAIMED
      }
      forget(owner, id)
      return result
    },
  }
}
