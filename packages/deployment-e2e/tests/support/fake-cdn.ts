import { expect } from '@playwright/test'

export interface Purge {
  id: string
  at: number
  from: string
  zone: string
  tags: string[]
  evicted: number
  status: number
}

const QUIET_MS = 3000
const SETTLE_TIMEOUT_MS = 120_000
const SITE = 'www.rblocks.test'
const QUEUE = `rblocks:cdn:{e2e-zone}:${SITE}`

/** A tag as the site sends it to the CDN. */
export const cacheTag = (tag: string) =>
  `${SITE}/${encodeURIComponent(tag)}`.toLowerCase()

export const itemTag = (rowId: string) => cacheTag(`collection-item:${rowId}`)

const SITE_TAG = cacheTag('_N_T_/layout')

export const purgesTags =
  (...tags: string[]) =>
  (purge: Purge) =>
    purge.status === 200 && tags.every((tag) => purge.tags.includes(tag))

export const purgesWholeSite = (purge: Purge) =>
  purge.status === 200 && purge.tags.length === 1 && purge.tags[0] === SITE_TAG

export class FakeCdn {
  readonly #edge: string
  readonly #api: string
  readonly #valkey: (...args: string[]) => Promise<string>

  constructor(
    edge: string,
    api: string,
    valkey: (...args: string[]) => Promise<string>,
  ) {
    this.#edge = edge
    this.#api = api
    this.#valkey = valkey
  }

  get(path: string) {
    return fetch(`${this.#edge}${path}`)
  }

  async purges(after = 0) {
    const response = await fetch(`${this.#api}/__fake/purges`)
    return ((await response.json()) as Purge[]).slice(after)
  }

  async received() {
    return (await this.purges()).length
  }

  /** Waits until the site's purge queue in Valkey is empty and no purge arrived for a few seconds. */
  async settle() {
    const started = Date.now()
    await expect
      .poll(() => this.#busy(started), { timeout: SETTLE_TIMEOUT_MS })
      .toBe(false)
  }

  async #busy(started: number) {
    const [queued, purges] = await Promise.all([
      this.#valkey('EXISTS', `${QUEUE}:due`, `${QUEUE}:trail`),
      this.purges(),
    ])
    const quietSince = Math.max(started, purges.at(-1)?.at ?? 0)
    return Number(queued) > 0 || Date.now() - quietSince < QUIET_MS
  }
}
