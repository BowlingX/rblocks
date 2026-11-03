import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createEditingPresence, HOLD_MS } from './editing-presence.js'

function makeAwareness() {
  const calls: [string, unknown][] = []
  return {
    awareness: {
      setLocalStateField: (field: string, value: unknown) => {
        calls.push([field, value])
      },
    },
    calls,
  }
}

describe('createEditingPresence', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('publishes held targets immediately, only ever on the editing field', () => {
    const { awareness, calls } = makeAwareness()
    const presence = createEditingPresence(awareness)
    presence.hold([{ node: 'a' }])

    expect(calls).toEqual([
      ['editing', { doc: 'root', targets: [{ node: 'a' }] }],
    ])
  })

  it('merges overlapping holds and reaches null only after the last expires', () => {
    const { awareness, calls } = makeAwareness()
    const presence = createEditingPresence(awareness)
    const first = presence.hold([{ node: 'a' }])
    const second = presence.hold([{ node: 'b' }])

    expect(calls.at(-1)).toEqual([
      'editing',
      { doc: 'root', targets: [{ node: 'a' }, { node: 'b' }] },
    ])

    first.settle()
    vi.advanceTimersByTime(HOLD_MS)
    expect(calls.at(-1)).toEqual([
      'editing',
      { doc: 'root', targets: [{ node: 'b' }] },
    ])

    second.settle()
    vi.advanceTimersByTime(HOLD_MS)
    expect(calls.at(-1)).toEqual(['editing', null])
  })

  it('dedupes identical targets across holds', () => {
    const { awareness, calls } = makeAwareness()
    const presence = createEditingPresence(awareness)
    presence.hold([{ node: 'a' }, { node: 'b', path: 'content' }])
    presence.hold([{ node: 'a' }])

    expect(calls.at(-1)).toEqual([
      'editing',
      { doc: 'root', targets: [{ node: 'a' }, { node: 'b', path: 'content' }] },
    ])
  })

  it('republishes the union when a hold extends', () => {
    const { awareness, calls } = makeAwareness()
    const presence = createEditingPresence(awareness)
    const hold = presence.hold([{ node: 'a' }])
    hold.extend([{ node: 'created' }])

    expect(calls.at(-1)).toEqual([
      'editing',
      { doc: 'root', targets: [{ node: 'a' }, { node: 'created' }] },
    ])
  })

  it('schedules a single clear however often a hold settles', () => {
    const { awareness, calls } = makeAwareness()
    const presence = createEditingPresence(awareness)
    const hold = presence.hold([{ node: 'a' }])
    hold.settle()
    hold.settle()
    vi.advanceTimersByTime(HOLD_MS)

    expect(calls).toHaveLength(2)
    expect(calls.at(-1)).toEqual(['editing', null])
  })

  it('caps the published union', () => {
    const { awareness, calls } = makeAwareness()
    const presence = createEditingPresence(awareness)
    presence.hold(Array.from({ length: 20 }, (_, i) => ({ node: `node-${i}` })))

    const [, value] = calls.at(-1)!
    expect((value as { targets: unknown[] }).targets).toHaveLength(16)
  })

  it('dispose withdraws the claims on the wire once', () => {
    const { awareness, calls } = makeAwareness()
    const presence = createEditingPresence(awareness)
    presence.hold([{ node: 'a' }])
    presence.dispose()
    presence.dispose()

    expect(calls.at(-1)).toEqual(['editing', null])
    expect(calls.filter(([, value]) => value === null)).toHaveLength(1)
  })

  it('dispose publishes nothing once the claims are off the wire', () => {
    const { awareness, calls } = makeAwareness()
    const presence = createEditingPresence(awareness)
    presence.hold([{ node: 'a' }]).settle()
    vi.advanceTimersByTime(HOLD_MS)
    const before = calls.length
    presence.dispose()

    expect(calls).toHaveLength(before)
  })

  it('dispose cancels pending clears and blocks further publishes', () => {
    const { awareness, calls } = makeAwareness()
    const presence = createEditingPresence(awareness)
    const hold = presence.hold([{ node: 'a' }])
    hold.settle()
    presence.dispose()

    const before = calls.length
    vi.advanceTimersByTime(HOLD_MS * 2)
    presence.hold([{ node: 'b' }]).settle()
    vi.advanceTimersByTime(HOLD_MS * 2)

    expect(calls).toHaveLength(before)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('is a no-op without awareness', () => {
    const presence = createEditingPresence(null)
    expect(() => {
      const hold = presence.hold([{ node: 'a' }])
      hold.extend([{ node: 'b' }])
      hold.settle()
      presence.dispose()
    }).not.toThrow()
  })
})
