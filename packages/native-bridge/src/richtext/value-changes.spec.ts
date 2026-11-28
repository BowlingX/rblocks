import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { VALUE_CHANGE_INTERVAL, valueChanges } from './value-changes.js'

const doc = (text: string) => ({ type: 'doc', text })

describe('valueChanges', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('sends the first edit at once and the latest of later ones once an interval passed', () => {
    const send = vi.fn()
    const changes = valueChanges(send)
    changes.changed(() => doc('a'))
    expect(send).toHaveBeenCalledExactlyOnceWith(doc('a'))
    const skipped = vi.fn(() => doc('ab'))
    changes.changed(skipped)
    changes.changed(() => doc('abc'))
    vi.advanceTimersByTime(VALUE_CHANGE_INTERVAL - 1)
    expect(send).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(send).toHaveBeenLastCalledWith(doc('abc'))
    expect(skipped).not.toHaveBeenCalled()

    vi.advanceTimersByTime(VALUE_CHANGE_INTERVAL)
    expect(send).toHaveBeenCalledTimes(2)
    changes.changed(() => doc('abcd'))
    expect(send).toHaveBeenLastCalledWith(doc('abcd'))
  })

  it('sends a pending edit on flush, and nothing without one', () => {
    const send = vi.fn()
    const changes = valueChanges(send)
    changes.flush()
    expect(send).not.toHaveBeenCalled()
    changes.changed(() => doc('a'))
    changes.changed(() => doc('ab'))
    changes.flush()
    expect(send).toHaveBeenLastCalledWith(doc('ab'))
    vi.runAllTimers()
    expect(send).toHaveBeenCalledTimes(2)
    changes.changed(() => doc('abc'))
    expect(send).toHaveBeenLastCalledWith(doc('abc'))
  })
})
