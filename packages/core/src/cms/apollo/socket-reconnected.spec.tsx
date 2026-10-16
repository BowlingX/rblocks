import type { ReactNode } from 'react'

import type { Client } from 'graphql-ws'

import { renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import {
  reconnectSignal,
  SocketReconnectedContext,
  useOnSocketReconnect,
} from './socket-reconnected.js'

it('signals every connect after the first and a first connect that needed retries', () => {
  const connects: ((
    socket: unknown,
    payload: unknown,
    wasRetry: boolean,
  ) => void)[] = []
  const client = {
    on: (_event: string, listener: (typeof connects)[number]) => {
      connects.push(listener)
      return () => {}
    },
  } as unknown as Pick<Client, 'on'>
  const listener = vi.fn()

  const connect = (wasRetry: boolean) => connects[0]!(null, undefined, wasRetry)
  reconnectSignal(client)(listener)
  connect(false)
  expect(listener).not.toHaveBeenCalled()
  connect(false)
  expect(listener).toHaveBeenCalledTimes(1)

  const retried = vi.fn()
  connects.length = 0
  reconnectSignal(client)(retried)
  connect(true)
  expect(retried).toHaveBeenCalledTimes(1)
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
