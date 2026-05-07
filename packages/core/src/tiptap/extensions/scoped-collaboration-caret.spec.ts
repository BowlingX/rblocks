import { describe, expect, it, vi } from 'vitest'

import {
  type AwarenessLike,
  createScopedAwareness,
} from './scoped-collaboration-caret.js'

function makeFakeAwareness() {
  const setLocalStateField = vi.fn<(field: string, value: unknown) => void>()
  const on = vi.fn()
  const off = vi.fn()
  const getStates = vi.fn(() => new Map())
  const awareness = {
    setLocalStateField,
    on,
    off,
    getStates,
  } satisfies AwarenessLike
  return { awareness, setLocalStateField, on, off, getStates }
}

describe('createScopedAwareness', () => {
  it('passes through non-cursor field writes unchanged', () => {
    const { awareness, setLocalStateField } = makeFakeAwareness()
    const scoped = createScopedAwareness(awareness)

    scoped.setLocalStateField('user', { name: 'Bob', color: '#abc' })

    expect(setLocalStateField).toHaveBeenCalledExactlyOnceWith('user', {
      name: 'Bob',
      color: '#abc',
    })
  })

  it('passes through non-null cursor writes', () => {
    const { awareness, setLocalStateField } = makeFakeAwareness()
    const scoped = createScopedAwareness(awareness)
    const cursor = { anchor: 1, head: 2 }

    scoped.setLocalStateField('cursor', cursor)

    expect(setLocalStateField).toHaveBeenCalledExactlyOnceWith('cursor', cursor)
  })

  it('suppresses null cursor writes when this wrapper has not written', () => {
    const { awareness, setLocalStateField } = makeFakeAwareness()
    const scoped = createScopedAwareness(awareness)

    scoped.setLocalStateField('cursor', null)
    scoped.setLocalStateField('cursor', undefined)

    expect(setLocalStateField).not.toHaveBeenCalled()
  })

  it('allows null cursor writes after a non-null write', () => {
    const { awareness, setLocalStateField } = makeFakeAwareness()
    const scoped = createScopedAwareness(awareness)

    scoped.setLocalStateField('cursor', { anchor: 1, head: 2 })
    scoped.setLocalStateField('cursor', null)

    expect(setLocalStateField).toHaveBeenCalledTimes(2)
    expect(setLocalStateField).toHaveBeenNthCalledWith(2, 'cursor', null)
  })

  it('suppresses subsequent null writes after ownership has been released', () => {
    const { awareness, setLocalStateField } = makeFakeAwareness()
    const scoped = createScopedAwareness(awareness)

    scoped.setLocalStateField('cursor', { anchor: 1, head: 2 })
    scoped.setLocalStateField('cursor', null)
    scoped.setLocalStateField('cursor', null)

    expect(setLocalStateField).toHaveBeenCalledTimes(2)
  })

  it('isolates ownership per wrapper instance', () => {
    const { awareness, setLocalStateField } = makeFakeAwareness()
    const writer = createScopedAwareness(awareness)
    const observer = createScopedAwareness(awareness)

    writer.setLocalStateField('cursor', { anchor: 1, head: 2 })
    observer.setLocalStateField('cursor', null)

    expect(setLocalStateField).toHaveBeenCalledExactlyOnceWith('cursor', {
      anchor: 1,
      head: 2,
    })
  })

  it('forwards arbitrary methods bound to the underlying awareness', () => {
    const { awareness, on, off } = makeFakeAwareness()
    const scoped = createScopedAwareness(awareness) as AwarenessLike & {
      on: (event: string, handler: () => void) => void
      off: (event: string, handler: () => void) => void
    }
    const handler = () => {}

    scoped.on('change', handler)
    scoped.off('change', handler)

    expect(on).toHaveBeenCalledExactlyOnceWith('change', handler)
    expect(off).toHaveBeenCalledExactlyOnceWith('change', handler)
  })

  it('returns non-function properties as-is', () => {
    const target: AwarenessLike = {
      setLocalStateField: () => {},
      clientID: 42,
    }
    const scoped = createScopedAwareness(target)

    expect(scoped['clientID']).toBe(42)
  })
})
