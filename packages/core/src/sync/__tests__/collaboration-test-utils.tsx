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
  sessionAwareness = false,
) {
  const provider = new HocuspocusProvider({
    websocketProvider: socket,
    name,
    document,
    sessionAwareness,
  })
  provider.attach()
  return provider
}

export function providerMap(socket: HocuspocusProviderWebsocket) {
  return socket.configuration.providerMap
}

export function roomProvider(
  socket: HocuspocusProviderWebsocket,
  name: string,
) {
  const providers = [...providerMap(socket).values()]
  return providers.find((provider) => provider.configuration.name === name)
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

function addressOf(message: unknown) {
  if (!(message instanceof Uint8Array)) return null
  try {
    const decoder = decoding.createDecoder(message)
    const address = decoding.readVarString(decoder)
    return { address, type: decoding.readVarUint(decoder) }
  } catch {
    return null
  }
}

function framesOf(socket: HocuspocusProviderWebsocket, name: string) {
  const queue = (socket as unknown as { messageQueue: unknown[] }).messageQueue
  return [...queue, ...(sentFrames.get(socket) ?? [])]
    .map(addressOf)
    .filter((frame) => frame?.address.split('\0')[0] === name)
    .map((frame) => frame!)
}

export function frameTypes(socket: HocuspocusProviderWebsocket, name: string) {
  return framesOf(socket, name).map((frame) => frame.type)
}

export function closeFrames(socket: HocuspocusProviderWebsocket, name: string) {
  return frameTypes(socket, name).filter((type) => type === MessageType.CLOSE)
    .length
}

export function authAddresses(
  socket: HocuspocusProviderWebsocket,
  name: string,
) {
  return framesOf(socket, name)
    .filter((frame) => frame.type === MessageType.Auth)
    .map((frame) => frame.address)
}

export function receive(
  provider: HocuspocusProvider,
  write: (encoder: encoding.Encoder) => void,
) {
  const encoder = encoding.createEncoder()
  encoding.writeVarString(encoder, provider.effectiveName)
  write(encoder)
  provider.configuration.websocketProvider.onMessage(
    new MessageEvent('message', { data: encoding.toUint8Array(encoder) }),
  )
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
