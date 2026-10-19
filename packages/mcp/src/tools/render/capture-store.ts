import type { AuthInfo } from '@modelcontextprotocol/server'

import { LRUMap } from '@rblocks/core/internal/utils/lru-map.js'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

import type { CaptureResult } from './target.js'

const TTL_MS = 120_000
const CAPTURES_PER_OWNER = 8
const OWNERS = 64

export const CAPTURE_PENDING = 'pending'

interface Slot {
  owner: string
  expiresAt: number
  result: Promise<CaptureResult>
  resolve: (result: CaptureResult) => void
}

export interface CaptureOwner {
  /** Who may submit and read a capture. */
  id: string
  /** Whose captures count together: the subject, since anyone can register clients. */
  quota: string
}

const dropped = (slot: Slot) =>
  slot.resolve({
    error: 'newer captures took its place; call screenshot_preview again',
  })

const buckets = new LRUMap<string, LRUMap<string, Slot>>(OWNERS, (bucket) => {
  for (const slot of bucket.values()) dropped(slot)
})

/** Tokens rotate on refresh, so captures belong to the client and subject behind them. */
export function captureOwnerOf(auth: Pick<AuthInfo, 'clientId' | 'extra'>) {
  const subject = String(auth.extra?.['subject'] ?? '')
  const id = `${auth.clientId}:${subject}`
  return { id, quota: subject || id }
}

export function openCapture(owner: CaptureOwner, now = Date.now()) {
  const id = randomUUID()
  const { promise, resolve } = Promise.withResolvers<CaptureResult>()
  const bucket =
    buckets.get(owner.quota) ?? new LRUMap(CAPTURES_PER_OWNER, dropped)
  bucket.set(id, {
    owner: owner.id,
    expiresAt: now + TTL_MS,
    result: promise,
    resolve,
  })
  buckets.set(owner.quota, bucket)
  return id
}

function forget({ quota }: CaptureOwner, id: string) {
  const bucket = buckets.get(quota)
  bucket?.delete(id)
  if (bucket?.size === 0) buckets.delete(quota)
}

function slotOf(owner: CaptureOwner, id: string, now: number) {
  const slot = buckets.get(owner.quota)?.get(id)
  if (!slot || slot.owner !== owner.id) return null
  if (slot.expiresAt > now) return slot
  forget(owner, id)
  return null
}

export function fulfilCapture(
  owner: CaptureOwner,
  id: string,
  result: CaptureResult,
  now = Date.now(),
) {
  const slot = slotOf(owner, id, now)
  slot?.resolve(result)
  return slot !== null
}

/** Null for an unknown or expired id. */
export async function waitForCapture(
  owner: CaptureOwner,
  id: string,
  timeoutMs: number,
  now = Date.now(),
) {
  const slot = slotOf(owner, id, now)
  if (!slot) return null
  const controller = new AbortController()
  try {
    const result = await Promise.race([
      slot.result,
      delay<typeof CAPTURE_PENDING>(timeoutMs, CAPTURE_PENDING, {
        signal: controller.signal,
      }),
    ])
    if (result !== CAPTURE_PENDING) forget(owner, id)
    return result
  } finally {
    controller.abort()
  }
}
