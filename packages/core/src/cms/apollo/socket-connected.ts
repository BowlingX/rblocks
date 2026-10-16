import { createContext } from 'react'

/** Calls `listener` each time the subscription socket connects and returns its removal; a no-op without a socket. */
export const SocketConnectedContext = createContext<
  (listener: () => void) => () => void
>(() => () => {})
