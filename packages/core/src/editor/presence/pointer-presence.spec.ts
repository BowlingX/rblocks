import { describe, expect, it, vi } from 'vitest'

import { awarenessOf } from './__tests__/awareness.js'
import {
  computeRemotePointers,
  NO_POINTERS,
  publishPointer,
  type RemotePointer,
  reuseRemotePointers,
} from './pointer-presence.js'

const anchor = <T>(x: T, y: T) => ({ frame: 1024, node: null, x, y })

const at = <T>(x: T, y: T, doc = 'root') => ({ ...anchor(x, y), doc })

const user = (name = 'Remote User', color = '#123456') => ({ name, color })

describe('computeRemotePointers', () => {
  it('returns remote pointers matching the doc key sorted by client id', () => {
    const awareness = awarenessOf([
      [
        3,
        {
          user: user('Grace', '#222222'),
          pointer: at(5, 6, 'root'),
        },
      ],
      [
        2,
        {
          user: user('Ada', '#111111'),
          pointer: at(1, 2.5, 'root'),
        },
      ],
    ])

    expect(computeRemotePointers(awareness, 'root')).toEqual([
      { clientId: 2, name: 'Ada', color: '#111111', ...anchor(1, 2.5) },
      { clientId: 3, name: 'Grace', color: '#222222', ...anchor(5, 6) },
    ])
  })

  it('skips the local client', () => {
    const awareness = awarenessOf([
      [1, { user: user(), pointer: at(1, 2, 'root') }],
    ])

    expect(computeRemotePointers(awareness, 'root')).toBe(NO_POINTERS)
  })

  it('skips states without a valid user or pointer', () => {
    const awareness = awarenessOf([
      [2, { pointer: at(1, 2, 'root') }],
      [
        3,
        {
          user: { name: 42, color: '#ffffff' },
          pointer: at(1, 2, 'root'),
        },
      ],
      [4, { user: user() }],
      [5, { user: user(), pointer: null }],
      [6, { user: user(), pointer: 'garbage' }],
      [
        7,
        {
          user: { name: 'Mallory', color: '#000; position: fixed' },
          pointer: at(1, 2, 'root'),
        },
      ],
    ])

    expect(computeRemotePointers(awareness, 'root')).toBe(NO_POINTERS)
  })

  it('skips pointers for a different doc key', () => {
    const awareness = awarenessOf([
      [2, { user: user(), pointer: at(1, 2, 'symbol-a') }],
    ])

    expect(computeRemotePointers(awareness, 'root')).toBe(NO_POINTERS)
  })

  it('rejects non-finite and out-of-range coordinates', () => {
    const awareness = awarenessOf([
      [2, { user: user(), pointer: at(Number.NaN, 2, 'root') }],
      [
        3,
        {
          user: user(),
          pointer: at(1, Number.POSITIVE_INFINITY, 'root'),
        },
      ],
      [4, { user: user(), pointer: at(1e308, 2, 'root') }],
      [5, { user: user(), pointer: at<unknown>('10', 2, 'root') }],
    ])

    expect(computeRemotePointers(awareness, 'root')).toBe(NO_POINTERS)
  })
})

describe('reuseRemotePointers', () => {
  const pointer = (overrides: Partial<RemotePointer> = {}) => ({
    clientId: 2,
    name: 'Ada',
    color: '#111111',
    ...anchor(1, 2),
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
      ...awarenessOf([]),
      setLocalStateField,
    }

    publishPointer(awareness, at(1, 2))

    expect(setLocalStateField).toHaveBeenCalledExactlyOnceWith(
      'pointer',
      at(1, 2),
    )
  })

  it('falls back to setLocalState when local state is null', () => {
    const setLocalState = vi.fn()
    const setLocalStateField = vi.fn()
    const awareness = {
      ...awarenessOf([]),
      getLocalState: () => null,
      setLocalState,
      setLocalStateField,
    }

    publishPointer(awareness, at(1, 2))

    expect(setLocalState).toHaveBeenCalledExactlyOnceWith({
      pointer: at(1, 2, 'root'),
    })
    expect(setLocalStateField).not.toHaveBeenCalled()
  })

  it('skips clearing when local state is null', () => {
    const setLocalState = vi.fn()
    const setLocalStateField = vi.fn()
    const awareness = {
      ...awarenessOf([]),
      getLocalState: () => null,
      setLocalState,
      setLocalStateField,
    }

    publishPointer(awareness, null)

    expect(setLocalState).not.toHaveBeenCalled()
    expect(setLocalStateField).not.toHaveBeenCalled()
  })
})
