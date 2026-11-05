import { useMemo, type PropsWithChildren } from 'react'

import {
  HocuspocusProvider,
  type HocuspocusProviderWebsocket,
  MessageType,
  WebSocketStatus,
} from '@hocuspocus/provider'
import {
  HocuspocusContext,
  HocuspocusRoomContext,
} from '@hocuspocus/provider-react'
import * as decoding from 'lib0/decoding'
import * as encoding from 'lib0/encoding'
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

const sentFrames = new WeakMap<HocuspocusProviderWebsocket, unknown[]>()

export function connectStubSocket(socket: HocuspocusProviderWebsocket) {
  const sent: unknown[] = []
  sentFrames.set(socket, sent)
  const identifier = -1
  socket.webSocketHandlers[identifier] = {}
  socket.webSocket = {
    identifier,
    readyState: 1,
    send: (message: unknown) => sent.push(message),
    close() {},
  } as never
  socket.status = WebSocketStatus.Connected
  socket.receivedOnOpenPayload = new Event('open')
  return socket
}

function framesOf(
  socket: HocuspocusProviderWebsocket,
  name: string,
  type: MessageType,
) {
  const queue = (socket as unknown as { messageQueue: unknown[] }).messageQueue
  return [...queue, ...(sentFrames.get(socket) ?? [])].filter((message) => {
    if (!(message instanceof Uint8Array)) return false
    try {
      const decoder = decoding.createDecoder(message)
      return (
        decoding.readVarString(decoder) === name &&
        decoding.readVarUint(decoder) === type
      )
    } catch {
      return false
    }
  }).length
}

export function closeFrames(socket: HocuspocusProviderWebsocket, name: string) {
  return framesOf(socket, name, MessageType.CLOSE)
}

export function authFrames(socket: HocuspocusProviderWebsocket, name: string) {
  return framesOf(socket, name, MessageType.Auth)
}

export function receive(
  socket: HocuspocusProviderWebsocket,
  name: string,
  write: (encoder: encoding.Encoder) => void,
) {
  const encoder = encoding.createEncoder()
  encoding.writeVarString(encoder, name)
  write(encoder)
  socket.onMessage(
    new MessageEvent('message', { data: encoding.toUint8Array(encoder) }),
  )
}

export function serverClosed(
  socket: HocuspocusProviderWebsocket,
  name: string,
) {
  receive(socket, name, (encoder) => {
    encoding.writeVarUint(encoder, MessageType.CLOSE)
    encoding.writeVarString(encoder, 'provider_initiated')
  })
}

export function SocketWrapper({
  socket,
  children,
}: PropsWithChildren<{ socket: HocuspocusProviderWebsocket }>) {
  const value = useMemo(() => ({ websocketProvider: socket }), [socket])
  return <HocuspocusContext value={value}>{children}</HocuspocusContext>
}

export function RoomWrapper({
  provider,
  children,
}: PropsWithChildren<{ provider: HocuspocusProvider }>) {
  const value = useMemo(() => ({ provider }), [provider])
  return <HocuspocusRoomContext value={value}>{children}</HocuspocusRoomContext>
}
