'use client'

import { type PropsWithChildren, useEffect, useRef } from 'react'

import type * as Y from 'yjs'

import { HocuspocusProviderWebsocketComponent } from '@hocuspocus/provider-react'

import { useCollaborationUrl } from './collaboration-url.js'
import { CollaborationWebsocket } from './collaboration-websocket.js'
import { DocumentRoom } from './document-room.js'
import { SocketSessionRotationBridge } from './socket-session-rotation-bridge.js'

type Props = PropsWithChildren<{
  id?: string
  document?: Y.Doc
}>

export const Hocuspocus = ({ children, id, document }: Props) => {
  const url = useCollaborationUrl()
  const websocketRef = useRef<CollaborationWebsocket | null>(null)
  const destroyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  if (!websocketRef.current) {
    websocketRef.current = new CollaborationWebsocket({ url })
  }

  useEffect(() => {
    if (destroyTimeoutRef.current) {
      clearTimeout(destroyTimeoutRef.current)
      destroyTimeoutRef.current = null
    }
    return () => {
      destroyTimeoutRef.current = setTimeout(() => {
        websocketRef.current?.destroy()
        websocketRef.current = null
      }, 0)
    }
  }, [])

  return (
    <HocuspocusProviderWebsocketComponent
      websocketProvider={websocketRef.current}
    >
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
