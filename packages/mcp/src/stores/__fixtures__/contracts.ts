import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { describe, expect, it } from 'vitest'

import type { OnceStore } from '../once-store.js'

import {
  CAPTURE_PENDING,
  CAPTURE_UNCLAIMED,
  type CaptureStore,
} from '../capture-store.js'

export const image = {
  data: 'iVBORw0KGgo=',
  mimeType: 'image/png' as const,
  width: 1024,
  height: 600,
  cropped: false,
}

export function newOwner(client = 'client') {
  const subject = randomUUID()
  return { id: `${client}:${subject}`, quota: subject }
}

async function waitingRead(store: CaptureStore) {
  const owner = newOwner()
  const id = await store.open(owner)
  const read = store.wait(owner, id, 5_000)
  await delay(20)
  return { owner, id, read }
}

async function expectHandedOver(
  store: CaptureStore,
  { owner, id, read }: Awaited<ReturnType<typeof waitingRead>>,
) {
  await expect(store.fulfil(owner, id, { image })).resolves.toBe(true)
  await expect(read).resolves.toEqual({ image })
}

export function describeCaptureStore(name: string, store: CaptureStore) {
  describe(`${name} capture store`, () => {
    it('hands a submitted image to the waiting reader', async () => {
      await expectHandedOver(store, await waitingRead(store))
    })

    it('returns an image submitted before the read', async () => {
      const owner = newOwner()
      const id = await store.open(owner)
      await store.fulfil(owner, id, { image })
      await expect(store.wait(owner, id, 5_000)).resolves.toEqual({ image })
    })

    it('reports unclaimed until a view picks the capture up, then pending', async () => {
      const owner = newOwner()
      const id = await store.open(owner)
      await expect(store.wait(owner, id, 1)).resolves.toBe(CAPTURE_UNCLAIMED)
      await expect(store.claim(owner, id)).resolves.toBe(true)
      await expect(store.wait(owner, id, 1)).resolves.toBe(CAPTURE_PENDING)
    })

    it('keeps captures to their owner', async () => {
      const owner = newOwner()
      const other = { id: `other:${owner.quota}`, quota: owner.quota }
      const id = await store.open(owner)
      await expect(store.fulfil(other, id, { image })).resolves.toBe(false)
      await expect(store.claim(other, id)).resolves.toBe(false)
      await expect(store.wait(other, id, 1)).resolves.toBeNull()
    })

    it('hands each capture out once', async () => {
      const owner = newOwner()
      const id = await store.open(owner)
      await store.fulfil(owner, id, { image })
      await store.wait(owner, id, 5_000)
      await expect(store.wait(owner, id, 1)).resolves.toBeNull()
      await expect(store.fulfil(owner, id, { image })).resolves.toBe(false)
    })

    it('drops the oldest capture of an owner with an error for its reader', async () => {
      const { owner, read } = await waitingRead(store)
      await Promise.all(Array.from({ length: 8 }, () => store.open(owner)))
      await expect(read).resolves.toMatchObject({
        error: expect.stringContaining('screenshot_preview'),
      })
    })

    it('frees the place of a capture once it is handed out', async () => {
      const waiting = await waitingRead(store)
      const taken = await store.open(waiting.owner)
      await store.fulfil(waiting.owner, taken, { image })
      await store.wait(waiting.owner, taken, 5_000)
      await Promise.all(
        Array.from({ length: 7 }, () => store.open(waiting.owner)),
      )
      await expectHandedOver(store, waiting)
    })

    it('keeps the captures of one subject when others open many', async () => {
      const owner = newOwner()
      const id = await store.open(owner)
      await Promise.all(
        Array.from({ length: 32 }, (_, index) =>
          store.open(newOwner(`client-${index}`)),
        ),
      )
      await expect(store.fulfil(owner, id, { image })).resolves.toBe(true)
    })
  })
}

export function describeOnceStore(name: string, store: OnceStore) {
  describe(`${name} once store`, () => {
    it('holds a key once until it expires', async () => {
      const key = randomUUID()
      await expect(store.claim(key, 60_000)).resolves.toBe(true)
      await expect(store.claim(key, 60_000)).resolves.toBe(false)
      await expect(store.claim(randomUUID(), 60_000)).resolves.toBe(true)
    })
  })
}
