'use client'

import { type PropsWithChildren } from 'react'

import type * as Y from 'yjs'

import { HocuspocusProviderWebsocketComponent } from '@hocuspocus/provider-react'

import { useCollaborationUrl } from './collaboration-url.js'
import { DocumentRoom } from './document-room.js'
import { SocketSessionRotationBridge } from './socket-session-rotation-bridge.js'

type Props = PropsWithChildren<{
  id?: string
  document?: Y.Doc
}>

export const Hocuspocus = ({ children, id, document }: Props) => {
  const url = useCollaborationUrl()
  return (
    <HocuspocusProviderWebsocketComponent url={url}>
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
