import { createContext, use, useEffect, useEffectEvent } from 'react'

import type { Client } from 'graphql-ws'

/** Calls `listener` each time the subscription socket reconnects, when events may have been missed, and returns its removal; a no-op without a socket. */
export const SocketReconnectedContext = createContext<
  (listener: () => void) => () => void
>(() => () => {})

/** Reconnects of a graphql-ws client, for `SocketReconnectedContext`: a retried connect, or any connect after the first. */
export function reconnectSignal(client: Pick<Client, 'on'>) {
  const listeners = new Set<() => void>()
  let connections = 0
  client.on('connected', (_socket, _payload, wasRetry) => {
    connections += 1
    if (!wasRetry && connections === 1) return
    for (const listener of listeners) listener()
  })
  return (listener: () => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
}

/** Runs `onReconnect` after the subscription socket reconnects, since the events of the gap never arrive. */
export function useOnSocketReconnect(onReconnect: () => void) {
  const subscribe = use(SocketReconnectedContext)
  const handle = useEffectEvent(onReconnect)
  useEffect(() => subscribe(() => handle()), [subscribe])
}
