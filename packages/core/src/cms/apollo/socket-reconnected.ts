import { createContext, use, useEffect, useEffectEvent } from 'react'

import { type Client, type Message, MessageType } from 'graphql-ws'

import { UNAUTHENTICATED_CODE } from '#auth-actions'
import { backoffMs } from '#utils/backoff-ms.js'

/** Calls `listener` each time events may have been missed, as the subscription socket reconnects or an event arrives with errors, and returns its removal; a no-op without a socket. */
export const SocketReconnectedContext = createContext<
  (listener: () => void) => () => void
>(() => () => {})

/** How long no event may fail until the pause before a signal is short again. */
const CALM_MS = 60_000

function isFailedEvent(message: Message) {
  return (
    message.type === MessageType.Next &&
    message.payload.errors?.some(
      ({ extensions }) => extensions?.['code'] !== UNAUTHENTICATED_CODE,
    )
  )
}

/** The gaps of a graphql-ws client, for `SocketReconnectedContext`: a retried connect, any connect after the first, and events with errors, unless they refuse the subscription. */
export function reconnectSignal(client: Pick<Client, 'on'>) {
  const listeners = new Set<() => void>()
  const signal = () => {
    for (const listener of listeners) listener()
  }
  let connections = 0
  client.on('connected', (_socket, _payload, wasRetry) => {
    connections += 1
    if (wasRetry || connections > 1) signal()
  })
  let pending: ReturnType<typeof setTimeout> | undefined
  let signals = 0
  let failedAt = 0
  client.on('message', (message) => {
    if (!isFailedEvent(message)) return
    if (Date.now() - failedAt > CALM_MS) signals = 0
    failedAt = Date.now()
    if (pending) return
    // Every open editor gets the same failed event, so each waits a little differently.
    const pause = backoffMs(signals) * (1 + Math.random())
    signals += 1
    pending = setTimeout(() => {
      pending = undefined
      signal()
    }, pause)
  })
  return (listener: () => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
}

/** Runs `onReconnect` after the subscription socket reconnects or an event arrives with errors, since what was missed never arrives. */
export function useOnSocketReconnect(onReconnect: () => void) {
  const subscribe = use(SocketReconnectedContext)
  const handle = useEffectEvent(onReconnect)
  useEffect(() => subscribe(() => handle()), [subscribe])
}
