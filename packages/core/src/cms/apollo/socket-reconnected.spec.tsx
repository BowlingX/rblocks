import type { ReactNode } from 'react'

import type { Client, Event } from 'graphql-ws'

import { renderHook } from '@testing-library/react'
import { MessageType } from 'graphql-ws'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { UNAUTHENTICATED_CODE } from '#auth-actions'

import {
  reconnectSignal,
  SocketReconnectedContext,
  useOnSocketReconnect,
} from './socket-reconnected.js'

type Listeners = Partial<Record<Event, (...args: unknown[]) => void>>

function signalled() {
  const listeners: Listeners = {}
  const client = {
    on: (event: Event, listener: Listeners[Event]) => {
      listeners[event] = listener
      return () => {}
    },
  } as unknown as Pick<Client, 'on'>
  const listener = vi.fn()
  reconnectSignal(client)(listener)
  return {
    listener,
    connect: (wasRetry: boolean) =>
      listeners.connected?.(null, undefined, wasRetry),
    receive: (payload: object) =>
      listeners.message?.({ type: MessageType.Next, id: '1', payload }),
  }
}

it('signals every connect after the first and a first connect that needed retries', () => {
  const { listener, connect } = signalled()
  connect(false)
  expect(listener).not.toHaveBeenCalled()
  connect(false)
  expect(listener).toHaveBeenCalledTimes(1)

  const retried = signalled()
  retried.connect(true)
  expect(retried.listener).toHaveBeenCalledTimes(1)
})

describe('events with errors', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const failed = {
    data: { publishChanged: null },
    errors: [{ message: 'Execution timeout exceeded' }],
  }

  it('signals once for all that come during a pause, which grows until a calm minute', () => {
    const { listener, receive } = signalled()
    for (const pause of [1000, 2000, 4000, 8000, 16_000, 30_000, 30_000]) {
      listener.mockClear()
      receive(failed)
      vi.advanceTimersByTime(pause - 1)
      receive(failed)
      expect(listener).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)
      expect(listener).toHaveBeenCalledTimes(1)
    }

    vi.advanceTimersByTime(60_000)
    receive(failed)
    vi.advanceTimersByTime(1000)
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('spreads the signals of several editors', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const { listener, receive } = signalled()
    receive(failed)
    vi.advanceTimersByTime(1499)
    expect(listener).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['an event that arrived', { data: { publishChanged: null } }],
    [
      'a refused subscription',
      {
        errors: [{ message: 'No', extensions: { code: UNAUTHENTICATED_CODE } }],
      },
    ],
  ])('stays quiet for %s', (_case, payload) => {
    const { listener, receive } = signalled()
    receive(payload)
    vi.advanceTimersByTime(5000)
    expect(listener).not.toHaveBeenCalled()
  })
})

it('runs the latest callback on each reconnect until it unmounts', () => {
  let reconnect = () => {}
  const subscribe = (listener: () => void) => {
    reconnect = listener
    return () => {
      reconnect = () => {}
    }
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SocketReconnectedContext value={subscribe}>
      {children}
    </SocketReconnectedContext>
  )
  const first = vi.fn()
  const second = vi.fn()
  const { rerender, unmount } = renderHook(
    ({ onReconnect }) => useOnSocketReconnect(onReconnect),
    { wrapper, initialProps: { onReconnect: first } },
  )

  rerender({ onReconnect: second })
  reconnect()
  unmount()
  reconnect()

  expect(first).not.toHaveBeenCalled()
  expect(second).toHaveBeenCalledOnce()
})
