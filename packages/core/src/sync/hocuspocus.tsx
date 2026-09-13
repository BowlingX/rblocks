'use client'

import type { PropsWithChildren } from 'react'

import type * as Y from 'yjs'

import { HocuspocusProviderWebsocketComponent } from '@hocuspocus/provider-react'

import { useCollaborationUrl } from './collaboration-url.js'
import { DocumentRoom } from './document-room.js'
import { SocketSessionRotationBridge } from './socket-session-rotation-bridge.js'
import { useCollaborationWebsocket } from './use-collaboration-websocket.js'

type Props = PropsWithChildren<{
  id?: string
  document?: Y.Doc
}>

export const Hocuspocus = ({ children, id, document }: Props) => {
  const websocket = useCollaborationWebsocket(useCollaborationUrl())

  return (
    <HocuspocusProviderWebsocketComponent websocketProvider={websocket}>
      <SocketSessionRotationBridge />
      {id && document ? (
        <DocumentRoom id={id} document={document}>
          {children}
        </DocumentRoom>
      ) : (
        children
      )}
    </HocuspocusProviderWebsocketComponent>
  )
}
