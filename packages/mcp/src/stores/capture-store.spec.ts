import { describe, expect, it } from 'vitest'

import {
  describeCaptureStore,
  image,
  newOwner,
} from './__fixtures__/contracts.js'
import { createMemoryCaptureStore } from './capture-store.js'

describeCaptureStore('memory', createMemoryCaptureStore())

describe('memory capture store', () => {
  it('forgets captures after the window', async () => {
    let now = 1_000
    const store = createMemoryCaptureStore(() => now)
    const owner = newOwner()
    const id = await store.open(owner)
    now = 1_000_000
    await expect(store.fulfil(owner, id, { image })).resolves.toBe(false)
    await expect(store.wait(owner, id, 1)).resolves.toBeNull()
  })
})
