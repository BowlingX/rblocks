import { createContext } from 'react'

/** Calls `listener` each time the subscription socket reconnects, when events may have been missed, and returns its removal; a no-op without a socket. */
export const SocketReconnectedContext = createContext<
  (listener: () => void) => () => void
>(() => () => {})
