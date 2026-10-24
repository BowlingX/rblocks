import { describe, expect, it, vi } from 'vitest'

import {
  computeRemotePointers,
  NO_POINTERS,
  type PresenceAwareness,
  type PresenceAwarenessState,
  publishPointer,
  type RemotePointer,
  reuseRemotePointers,
} from './pointer-presence.js'

const user = (name = 'Remote User', color = '#123456') => ({ name, color })

function makeAwareness(
  states: Map<number, PresenceAwarenessState>,
  clientID = 1,
) {
  return {
    clientID,
    getLocalState: () => ({}),
    setLocalState: () => {},
    setLocalStateField: () => {},
    getStates: () => states,
    on: () => {},
    off: () => {},
  } satisfies PresenceAwareness
}

describe('computeRemotePointers', () => {
  it('returns remote pointers matching the doc key sorted by client id', () => {
    const states = new Map<number, PresenceAwarenessState>([
      [
        3,
        {
          user: user('Grace', '#222222'),
          pointer: { x: 5, y: 6, doc: 'root' },
        },
      ],
      [
        2,
        {
          user: user('Ada', '#111111'),
          pointer: { x: 1, y: 2.5, doc: 'root' },
        },
      ],
    ])

    expect(computeRemotePointers(makeAwareness(states), 'root')).toEqual([
      { clientId: 2, name: 'Ada', color: '#111111', x: 1, y: 2.5 },
      { clientId: 3, name: 'Grace', color: '#222222', x: 5, y: 6 },
    ])
  })

  it('skips the local client', () => {
    const states = new Map<number, PresenceAwarenessState>([
      [1, { user: user(), pointer: { x: 1, y: 2, doc: 'root' } }],
    ])

    expect(computeRemotePointers(makeAwareness(states, 1), 'root')).toBe(
      NO_POINTERS,
    )
  })

  it('skips states without a valid user or pointer', () => {
    const states = new Map<number, PresenceAwarenessState>([
      [2, { pointer: { x: 1, y: 2, doc: 'root' } }],
      [
        3,
        {
          user: { name: 42, color: '#ffffff' },
          pointer: { x: 1, y: 2, doc: 'root' },
        },
      ],
      [4, { user: user() }],
      [5, { user: user(), pointer: null }],
      [6, { user: user(), pointer: 'garbage' }],
      [
        7,
        {
          user: { name: 'Mallory', color: '#000; position: fixed' },
          pointer: { x: 1, y: 2, doc: 'root' },
        },
      ],
    ])

    expect(computeRemotePointers(makeAwareness(states), 'root')).toBe(
      NO_POINTERS,
    )
  })

  it('skips pointers for a different doc key', () => {
    const states = new Map<number, PresenceAwarenessState>([
      [2, { user: user(), pointer: { x: 1, y: 2, doc: 'symbol-a' } }],
    ])

    expect(computeRemotePointers(makeAwareness(states), 'root')).toBe(
      NO_POINTERS,
    )
  })

  it('rejects non-finite and out-of-range coordinates', () => {
    const states = new Map<number, PresenceAwarenessState>([
      [2, { user: user(), pointer: { x: Number.NaN, y: 2, doc: 'root' } }],
      [
        3,
        {
          user: user(),
          pointer: { x: 1, y: Number.POSITIVE_INFINITY, doc: 'root' },
        },
      ],
      [4, { user: user(), pointer: { x: 1e308, y: 2, doc: 'root' } }],
      [5, { user: user(), pointer: { x: '10', y: 2, doc: 'root' } }],
    ])

    expect(computeRemotePointers(makeAwareness(states), 'root')).toBe(
      NO_POINTERS,
    )
  })
})

describe('reuseRemotePointers', () => {
  const pointer = (overrides: Partial<RemotePointer> = {}) => ({
    clientId: 2,
    name: 'Ada',
    color: '#111111',
    x: 1,
    y: 2,
    ...overrides,
  })

  it('returns the previous array for identical content', () => {
    const prev = [pointer()]
    expect(reuseRemotePointers(prev, [pointer()])).toBe(prev)
  })

  it('keeps the identity of an unmoved pointer when another moves', () => {
    const prev = [pointer(), pointer({ clientId: 3, name: 'Grace' })]
    const next = [pointer(), pointer({ clientId: 3, name: 'Grace', x: 9 })]

    const result = reuseRemotePointers(prev, next)
    expect(result).not.toBe(prev)
    expect(result[0]).toBe(prev[0])
    expect(result[1]).toBe(next[1])
  })

  it('keeps surviving identities when a pointer clears', () => {
    const prev = [pointer(), pointer({ clientId: 3, name: 'Grace' })]

    const result = reuseRemotePointers(prev, [
      pointer({ clientId: 3, name: 'Grace' }),
    ])
    expect(result).toHaveLength(1)
    expect(result[0]).toBe(prev[1])
  })
})

describe('publishPointer', () => {
  it('writes via setLocalStateField when local state exists', () => {
    const setLocalStateField = vi.fn()
    const awareness = {
      ...makeAwareness(new Map()),
      setLocalStateField,
    }

    publishPointer(awareness, { x: 1, y: 2, doc: 'root' })

    expect(setLocalStateField).toHaveBeenCalledExactlyOnceWith('pointer', {
      x: 1,
      y: 2,
      doc: 'root',
    })
  })

  it('falls back to setLocalState when local state is null', () => {
    const setLocalState = vi.fn()
    const setLocalStateField = vi.fn()
    const awareness = {
      ...makeAwareness(new Map()),
      getLocalState: () => null,
      setLocalState,
      setLocalStateField,
    }

    publishPointer(awareness, { x: 1, y: 2, doc: 'root' })

    expect(setLocalState).toHaveBeenCalledExactlyOnceWith({
      pointer: { x: 1, y: 2, doc: 'root' },
    })
    expect(setLocalStateField).not.toHaveBeenCalled()
  })

  it('skips clearing when local state is null', () => {
    const setLocalState = vi.fn()
    const setLocalStateField = vi.fn()
    const awareness = {
      ...makeAwareness(new Map()),
      getLocalState: () => null,
      setLocalState,
      setLocalStateField,
    }

    publishPointer(awareness, null)

    expect(setLocalState).not.toHaveBeenCalled()
    expect(setLocalStateField).not.toHaveBeenCalled()
  })
})
