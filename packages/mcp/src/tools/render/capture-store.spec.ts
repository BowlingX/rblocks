import { describe, expect, it } from 'vitest'

import {
  CAPTURE_PENDING,
  fulfilCapture,
  openCapture,
  waitForCapture,
} from './capture-store.js'

const image = {
  data: 'iVBORw0KGgo=',
  mimeType: 'image/png' as const,
  width: 1024,
  height: 600,
  cropped: false,
}

const owner = { id: 'client:user', quota: 'user' }

describe('capture store', () => {
  it('hands a submitted image to the waiting reader', async () => {
    const id = openCapture(owner)
    const read = waitForCapture(owner, id, 5_000)
    expect(fulfilCapture(owner, id, { image })).toBe(true)
    await expect(read).resolves.toEqual({ image })
  })

  it('reports pending until the view submits', async () => {
    const id = openCapture(owner)
    await expect(waitForCapture(owner, id, 1)).resolves.toBe(CAPTURE_PENDING)
  })

  it('keeps captures to their owner and forgets them after the window', async () => {
    const other = { id: 'other:user', quota: 'user' }
    const id = openCapture(owner, 1000)
    expect(fulfilCapture(other, id, { image }, 1000)).toBe(false)
    await expect(waitForCapture(other, id, 1, 1000)).resolves.toBeNull()
    await expect(waitForCapture(owner, id, 1, 1_000_000)).resolves.toBeNull()
  })

  it('drops the oldest capture of an owner with an error for its reader', async () => {
    const id = openCapture(owner)
    const read = waitForCapture(owner, id, 5_000)
    for (let index = 0; index < 8; index += 1) openCapture(owner)
    await expect(read).resolves.toMatchObject({
      error: expect.stringContaining('screenshot_preview'),
    })
  })

  it('keeps the captures of one subject when others open many', () => {
    const id = openCapture(owner)
    for (let index = 0; index < 32; index += 1) {
      openCapture({ id: `client-${index}:intruder`, quota: 'intruder' })
    }
    expect(fulfilCapture(owner, id, { image })).toBe(true)
  })
})
