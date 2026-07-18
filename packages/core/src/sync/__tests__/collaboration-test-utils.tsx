import { useMemo, type PropsWithChildren } from 'react'

import {
  HocuspocusProvider,
  type HocuspocusProviderWebsocket,
  MessageType,
} from '@hocuspocus/provider'
import {
  HocuspocusContext,
  HocuspocusRoomContext,
} from '@hocuspocus/provider-react'
import * as decoding from 'lib0/decoding'
import { afterEach } from 'vitest'
import * as Y from 'yjs'

import { CollaborationWebsocket } from '../collaboration-websocket.js'

class StubWebSocket {
  close() {}
  send() {}
}

const sockets: CollaborationWebsocket[] = []

afterEach(() => {
  for (const socket of sockets.splice(0)) socket.destroy()
})

export function createStubSocket() {
  const socket = new CollaborationWebsocket({
    url: 'ws://stub',
    autoConnect: false,
    WebSocketPolyfill: StubWebSocket as never,
  })
  sockets.push(socket)
  return socket
}

export function createAttachedProvider(
  socket: HocuspocusProviderWebsocket,
  name: string,
  document = new Y.Doc(),
) {
  const provider = new HocuspocusProvider({
    websocketProvider: socket,
    name,
    document,
    sessionAwareness: false,
  })
  provider.attach()
  return provider
}

export function providerMap(socket: HocuspocusProviderWebsocket) {
  return socket.configuration.providerMap
}

export function closeFrames(socket: HocuspocusProviderWebsocket, name: string) {
  const queue = (socket as unknown as { messageQueue: unknown[] }).messageQueue
  return queue.filter((message) => {
    if (!(message instanceof Uint8Array)) return false
    try {
      const decoder = decoding.createDecoder(message)
      return (
        decoding.readVarString(decoder) === name &&
        decoding.readVarUint(decoder) === MessageType.CLOSE
      )
    } catch {
      return false
    }
  }).length
}

export function SocketWrapper({
  socket,
  children,
}: PropsWithChildren<{ socket: HocuspocusProviderWebsocket }>) {
  const value = useMemo(() => ({ websocketProvider: socket }), [socket])
  return (
    <HocuspocusContext.Provider value={value}>
      {children}
    </HocuspocusContext.Provider>
  )
}

export function RoomWrapper({
  provider,
  children,
}: PropsWithChildren<{ provider: HocuspocusProvider }>) {
  const value = useMemo(() => ({ provider }), [provider])
  return (
    <HocuspocusRoomContext.Provider value={value}>
      {children}
    </HocuspocusRoomContext.Provider>
  )
}
