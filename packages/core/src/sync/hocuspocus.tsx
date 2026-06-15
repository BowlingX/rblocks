'use client'

import { type PropsWithChildren } from 'react'

import type * as Y from 'yjs'

import { HocuspocusProviderWebsocketComponent } from '@hocuspocus/provider-react'

import { DocumentRoom } from './document-room.js'
import { SocketSessionRotationBridge } from './socket-session-rotation-bridge.js'

type Props = PropsWithChildren<{
  id?: string
  document?: Y.Doc
}>

/**
 * Hocuspocus collaboration websocket provider. Children render under a shared
 * websocket connection. Optionally opens a specific document room when both
 * `id` and `document` are provided — for multi-room setups, mount nested
 * `<DocumentRoom>`s instead and leave these props off.
 */
export const Hocuspocus = ({ children, id, document }: Props) => {
  return (
    <HocuspocusProviderWebsocketComponent
      url={`ws://${location.hostname}:9005/api/collaboration`}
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
