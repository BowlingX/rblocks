import { expect, it, vi } from 'vitest'

import { createMemoryChannel } from './memory.js'

it('delivers envelopes and answers as JSON', async () => {
  const { page, native } = createMemoryChannel()
  const handler = vi.fn(async () => ({ at: new Date(0), skipped: undefined }))
  native.listen(handler)

  await expect(
    page.post({ kind: 'event', dropped: undefined }),
  ).resolves.toEqual({
    at: '1970-01-01T00:00:00.000Z',
  })
  expect(handler).toHaveBeenCalledWith({ kind: 'event' })
})

it('answers undefined with null', async () => {
  const { page, native } = createMemoryChannel()
  page.listen(async () => {})
  await expect(native.post({})).resolves.toBeNull()
})

it('rejects a post nothing listens to', async () => {
  const { page, native } = createMemoryChannel()
  const stop = native.listen(async () => null)
  stop()
  await expect(page.post({})).rejects.toThrow('Nothing listens')
})

it('keeps a newer listener when an older one stops', async () => {
  const { page, native } = createMemoryChannel()
  const stopOld = native.listen(async () => 'old')
  native.listen(async () => 'new')
  stopOld()
  await expect(page.post({})).resolves.toBe('new')
})
