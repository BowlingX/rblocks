import { createElement, type PropsWithChildren } from 'react'

import type { HocuspocusProvider } from '@hocuspocus/provider'

import { HocuspocusRoomContext } from '@hocuspocus/provider-react'
import { act, render, renderHook, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EXIT_FADE_MS, EXIT_GRACE_MS } from '#ui/transition'

import type { PresenceAwareness } from './pointer-presence.js'

import { RemoteCursorLayer } from './remote-cursor-layer.js'
import { useRemotePointers } from './use-remote-pointers.js'

type ChangeHandler = () => void

function createHarness(clientID = 1) {
  const states = new Map<number, Record<string, unknown>>()
  const handlers = new Set<ChangeHandler>()
  const awareness = {
    clientID,
    getLocalState: () => ({}),
    setLocalState: () => {},
    setLocalStateField: () => {},
    getStates: () => states,
    on: (_event: 'change', handler: ChangeHandler) => {
      handlers.add(handler)
    },
    off: (_event: 'change', handler: ChangeHandler) => {
      handlers.delete(handler)
    },
  } satisfies PresenceAwareness
  const provider = { awareness } as unknown as HocuspocusProvider

  const wrapper = ({ children }: PropsWithChildren) =>
    createElement(
      HocuspocusRoomContext.Provider,
      { value: { provider } },
      children,
    )

  const setRemoteState = (
    clientId: number,
    state: Record<string, unknown> | null,
  ) => {
    if (state) states.set(clientId, state)
    else states.delete(clientId)
    act(() => {
      for (const handler of handlers) handler()
    })
  }

  return { awareness, wrapper, setRemoteState }
}

const remoteState = (x: number, y: number, doc = 'root') => ({
  user: { name: 'Remote User', color: '#123456' },
  pointer: { x, y, doc },
})

afterEach(() => {
  document.body.innerHTML = ''
})

describe('RemoteCursorLayer', () => {
  it('renders a cursor with a name chip for a remote pointer', () => {
    const { wrapper, setRemoteState } = createHarness()
    render(<RemoteCursorLayer />, { wrapper })

    expect(screen.queryByText('Remote User')).toBeNull()

    setRemoteState(2, remoteState(100, 50))

    const chip = screen.getByText('Remote User')
    const cursor = chip.parentElement?.parentElement
    expect(cursor?.style.transform).toBe('translate(100px, 50px)')
    expect(cursor?.style.getPropertyValue('--blocks-collab-color')).toBe(
      '#123456',
    )
  })

  it('fades the cursor out when the remote pointer clears', () => {
    vi.useFakeTimers()
    try {
      const { wrapper, setRemoteState } = createHarness()
      render(<RemoteCursorLayer />, { wrapper })

      setRemoteState(2, remoteState(100, 50))
      expect(screen.queryByText('Remote User')).not.toBeNull()

      setRemoteState(2, {
        user: { name: 'Remote User', color: '#123456' },
        pointer: null,
      })
      expect(screen.queryByText('Remote User')).not.toBeNull()

      act(() => vi.advanceTimersByTime(EXIT_FADE_MS + EXIT_GRACE_MS))
      expect(screen.queryByText('Remote User')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('ignores pointers from a different document', () => {
    const { wrapper, setRemoteState } = createHarness()
    render(<RemoteCursorLayer />, { wrapper })

    setRemoteState(2, remoteState(100, 50, 'symbol-a'))

    expect(screen.queryByText('Remote User')).toBeNull()
  })

  it('ignores the local client', () => {
    const { wrapper, setRemoteState } = createHarness(7)
    render(<RemoteCursorLayer />, { wrapper })

    setRemoteState(7, remoteState(100, 50))

    expect(screen.queryByText('Remote User')).toBeNull()
  })

  it('renders one cursor per remote client', () => {
    const { wrapper, setRemoteState } = createHarness()
    render(<RemoteCursorLayer />, { wrapper })

    setRemoteState(2, {
      user: { name: 'Ada', color: '#111111' },
      pointer: { x: 1, y: 2, doc: 'root' },
    })
    setRemoteState(3, {
      user: { name: 'Grace', color: '#222222' },
      pointer: { x: 3, y: 4, doc: 'root' },
    })

    expect(screen.queryByText('Ada')).not.toBeNull()
    expect(screen.queryByText('Grace')).not.toBeNull()
  })

  it('renders nothing without a provider', () => {
    const { container } = render(<RemoteCursorLayer />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('useRemotePointers', () => {
  it('keeps the snapshot referentially stable across unrelated awareness churn', () => {
    const { awareness, setRemoteState } = createHarness()
    const { result } = renderHook(() => useRemotePointers(awareness, 'root'))

    const userField = { name: 'Ada', color: '#111111' }
    setRemoteState(2, {
      user: userField,
      pointer: { x: 1, y: 2, doc: 'root' },
      cursor: { anchor: 1, head: 1 },
    })

    const first = result.current
    expect(first).toHaveLength(1)

    setRemoteState(2, {
      user: userField,
      pointer: { x: 1, y: 2, doc: 'root' },
      cursor: { anchor: 5, head: 5 },
    })

    expect(result.current).toBe(first)
  })

  it('updates the snapshot when a pointer moves', () => {
    const { awareness, setRemoteState } = createHarness()
    const { result } = renderHook(() => useRemotePointers(awareness, 'root'))

    setRemoteState(2, remoteState(1, 2))
    const first = result.current

    setRemoteState(2, remoteState(3, 4))

    expect(result.current).not.toBe(first)
    expect(result.current[0]).toMatchObject({ x: 3, y: 4 })
  })

  it('keeps the identity of an unmoved pointer when another moves', () => {
    const { awareness, setRemoteState } = createHarness()
    const { result } = renderHook(() => useRemotePointers(awareness, 'root'))

    setRemoteState(2, {
      user: { name: 'Ada', color: '#111111' },
      pointer: { x: 1, y: 2, doc: 'root' },
    })
    setRemoteState(3, {
      user: { name: 'Grace', color: '#222222' },
      pointer: { x: 3, y: 4, doc: 'root' },
    })
    const first = result.current

    setRemoteState(3, {
      user: { name: 'Grace', color: '#222222' },
      pointer: { x: 5, y: 6, doc: 'root' },
    })

    expect(result.current[0]).toBe(first[0])
    expect(result.current[1]).not.toBe(first[1])
    expect(result.current[1]).toMatchObject({ x: 5, y: 6 })
  })

  it('returns the empty snapshot without awareness', () => {
    const { result } = renderHook(() => useRemotePointers(null, 'root'))
    expect(result.current).toEqual([])
  })
})
