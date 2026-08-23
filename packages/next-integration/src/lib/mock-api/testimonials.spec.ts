import { afterEach, describe, expect, it, vi } from 'vitest'

import { fetchTestimonials } from './testimonials'

describe('fetchTestimonials', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns the pool in order, at least one item', async () => {
    vi.useFakeTimers()
    const pending = Promise.all([
      fetchTestimonials(2),
      fetchTestimonials(0),
      fetchTestimonials(Number.NaN),
    ])
    await vi.runAllTimersAsync()
    const [two, zero, nan] = await pending
    expect(two.map((t) => t.id)).toEqual(['t1', 't2'])
    expect(zero).toHaveLength(1)
    expect(nan).toHaveLength(1)
  })
})
