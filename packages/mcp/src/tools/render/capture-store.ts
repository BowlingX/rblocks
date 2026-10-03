import type { AuthInfo } from '@modelcontextprotocol/server'

import { LRUMap } from '@rblocks/core/internal/utils/lru-map.js'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

import type { CaptureResult } from './target.js'

const TTL_MS = 120_000

export const CAPTURE_PENDING = 'pending'

interface Slot {
  owner: string
  expiresAt: number
  result: Promise<CaptureResult>
  resolve: (result: CaptureResult) => void
}

const slots = new LRUMap<string, Slot>(16)

/** Tokens rotate on refresh, so captures belong to the client and subject behind them. */
export function captureOwnerOf(auth: Pick<AuthInfo, 'clientId' | 'extra'>) {
  return `${auth.clientId}:${String(auth.extra?.['subject'] ?? '')}`
}

export function openCapture(owner: string, now = Date.now()) {
  const id = randomUUID()
  const { promise, resolve } = Promise.withResolvers<CaptureResult>()
  slots.set(id, { owner, expiresAt: now + TTL_MS, result: promise, resolve })
  return id
}

function slotOf(owner: string, id: string, now: number) {
  const slot = slots.get(id)
  if (!slot || slot.owner !== owner) return null
  if (slot.expiresAt > now) return slot
  slots.delete(id)
  return null
}

export function fulfilCapture(
  owner: string,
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
  owner: string,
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
    if (result !== CAPTURE_PENDING) slots.delete(id)
    return result
  } finally {
    controller.abort()
  }
}
