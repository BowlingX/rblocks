'use client'

import type { PropsWithChildren } from 'react'

import { HocuspocusProviderWebsocketComponent } from '@hocuspocus/provider-react'

import { useCollaborationUrl } from './collaboration-url.js'
import { SocketSessionRotationBridge } from './socket-session-rotation-bridge.js'
import { useCollaborationWebsocket } from './use-collaboration-websocket.js'

export const Hocuspocus = ({ children }: PropsWithChildren) => {
  const websocket = useCollaborationWebsocket(useCollaborationUrl())

  return (
    <HocuspocusProviderWebsocketComponent websocketProvider={websocket}>
      <SocketSessionRotationBridge />
      {children}
    </HocuspocusProviderWebsocketComponent>
  )
}
