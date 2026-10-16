import type { Client } from 'graphql-ws'

import { expect, it, vi } from 'vitest'

import { reconnectSignal } from './socket-reconnected.js'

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
