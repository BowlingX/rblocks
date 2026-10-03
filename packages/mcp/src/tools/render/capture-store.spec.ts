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

describe('capture store', () => {
  it('hands a submitted image to the waiting reader', async () => {
    const id = openCapture('owner')
    const read = waitForCapture('owner', id, 5_000)
    expect(fulfilCapture('owner', id, { image })).toBe(true)
    await expect(read).resolves.toEqual({ image })
  })

  it('reports pending until the view submits', async () => {
    const id = openCapture('owner')
    await expect(waitForCapture('owner', id, 1)).resolves.toBe(CAPTURE_PENDING)
  })

  it('keeps captures to their owner and forgets them after the window', async () => {
    const id = openCapture('owner', 1000)
    expect(fulfilCapture('other', id, { image }, 1000)).toBe(false)
    await expect(waitForCapture('other', id, 1, 1000)).resolves.toBeNull()
    await expect(waitForCapture('owner', id, 1, 1_000_000)).resolves.toBeNull()
  })
})
