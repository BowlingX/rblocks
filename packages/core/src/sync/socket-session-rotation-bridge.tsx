'use client'

import { use, useCallback, useEffect } from 'react'

import { WebSocketStatus } from '@hocuspocus/provider'
import { HocuspocusContext } from '@hocuspocus/provider-react'

import { useOnSessionTokenRotation } from '#app/auth/use-session-token-rotation.js'
import { onSessionRenewed } from '#app/session-expired/session-recovery.js'

export function SocketSessionRotationBridge() {
  const context = use(HocuspocusContext)
  const websocketProvider = context?.websocketProvider

  // `disconnect()` closes the socket asynchronously and clears the reconnect
  // flag; calling `connect()` before the close event lands is a no-op (status
  // is still Connected). Reconnect once the provider reports the disconnect.
  const reconnect = useCallback(() => {
    if (!websocketProvider) return
    if (websocketProvider.status === WebSocketStatus.Disconnected) {
      void websocketProvider.connect()
      return
    }
    const handleDisconnect = () => {
      websocketProvider.off('disconnect', handleDisconnect)
      void websocketProvider.connect()
    }
    websocketProvider.on('disconnect', handleDisconnect)
    websocketProvider.disconnect()
  }, [websocketProvider])

  useOnSessionTokenRotation(reconnect)
  useEffect(() => onSessionRenewed(reconnect), [reconnect])
  return null
}
