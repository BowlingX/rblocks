import { describe, expect, it } from 'vitest'

import { describeOnceStore } from './__fixtures__/contracts.js'
import { createMemoryOnceStore, dpopReplayStoreOf } from './once-store.js'

describeOnceStore('memory', createMemoryOnceStore())

describe('memory once store', () => {
  it('lets a key go when it expires', async () => {
    let now = 0
    const store = createMemoryOnceStore(() => now)
    await store.claim('nonce', 1_000)
    now = 1_000
    await expect(store.claim('nonce', 1_000)).resolves.toBe(true)
  })
})

describe('dpopReplayStoreOf', () => {
  it('refuses a proof key until the proof expires', async () => {
    const replay = dpopReplayStoreOf(createMemoryOnceStore())
    const reservation = {
      key: 'proof',
      now: new Date(0),
      expiresAt: new Date(300_000),
    }
    await expect(replay.reserve(reservation)).resolves.toBe(true)
    await expect(replay.reserve(reservation)).resolves.toBe(false)
  })
})
