import { chunk } from 'es-toolkit'

import type { CloudflareZone } from '#cdn/env.js'

import {
  type PurgeBatch,
  purgeLimits,
  type PurgeQueue,
  TAGS_PER_REQUEST,
} from '#cdn/purge-queue.js'

/** The queue of one instance, with its own share of the rate limit. */
export class MemoryPurgeQueue implements PurgeQueue {
  readonly #pending = new Set<string>()
  readonly #limits: ReturnType<typeof purgeLimits>
  #tokens: number
  #refilledAt = Date.now()
  #heldUntil = 0

  constructor(zone: CloudflareZone) {
    this.#limits = purgeLimits(zone)
    this.#tokens = this.#limits.rate.burst
  }

  add(tags: string[]) {
    for (const tag of tags) this.#pending.add(tag)
    return Promise.resolve()
  }

  retry(tags: string[], delayMs: number, unsent: number) {
    const now = Date.now()
    this.#heldUntil = Math.max(this.#heldUntil, now + delayMs)
    this.#refill(now)
    this.#tokens = Math.min(this.#limits.rate.burst, this.#tokens + unsent)
    return this.add(tags)
  }

  spend() {
    this.#refill(Date.now())
    this.#tokens -= 1
    return Promise.resolve()
  }

  take() {
    return Promise.resolve(this.#batch())
  }

  #refill(now: number) {
    const { rate } = this.#limits
    this.#tokens = Math.min(
      rate.burst,
      this.#tokens + (now - this.#refilledAt) / rate.refillMs,
    )
    this.#refilledAt = now
  }

  #batch(): PurgeBatch {
    const now = Date.now()
    const { siteTag, rate } = this.#limits
    this.#refill(now)
    if (this.#pending.size === 0) return { requests: [] }
    const waitMs = Math.max(
      this.#heldUntil - now,
      (1 - this.#tokens) * rate.refillMs,
    )
    if (waitMs > 0) return { requests: [], nextMs: waitMs }
    const tags = [...this.#pending]
    this.#pending.clear()
    const escalate =
      tags.includes(siteTag) ||
      Math.ceil(tags.length / TAGS_PER_REQUEST) > this.#tokens
    const requests = escalate ? [[siteTag]] : chunk(tags, TAGS_PER_REQUEST)
    this.#tokens -= requests.length
    return { requests }
  }
}
