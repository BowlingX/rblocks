import { afterEach, describe, expect, it, vi } from 'vitest'

import { subscribeToNewsletter } from './newsletter'

async function subscribe(email: string) {
  const pending = subscribeToNewsletter(email)
  await vi.runAllTimersAsync()
  return pending
}

describe('subscribeToNewsletter', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('accepts an address once, ignoring case and whitespace', async () => {
    vi.useFakeTimers()
    await expect(subscribe('Guest@adonis.example')).resolves.toBe('subscribed')
    await expect(subscribe(' guest@ADONIS.example ')).resolves.toBe('duplicate')
  })

  it('forgets earlier addresses once the list is full', async () => {
    vi.useFakeTimers()
    const filled = Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        subscribeToNewsletter(`guest-${i}@adonis.example`),
      ),
    )
    await vi.runAllTimersAsync()
    await filled
    await expect(subscribe('guest@adonis.example')).resolves.toBe('subscribed')
  })
})
