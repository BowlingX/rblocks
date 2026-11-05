import { MessageType } from '@hocuspocus/provider'
import * as encoding from 'lib0/encoding'
import { expect, it } from 'vitest'

import {
  authFrames,
  closeFrames,
  connectStubSocket,
  createAttachedProvider,
  createStubSocket,
  providerMap,
  receive,
  serverClosed,
} from './__tests__/collaboration-test-utils.js'

const settled = () => new Promise((resolve) => setTimeout(resolve))

async function leftRoom() {
  const socket = connectStubSocket(createStubSocket())
  createAttachedProvider(socket, 'room')
  await settled()
  providerMap(socket).get('room')!.detach()
  const next = createAttachedProvider(socket, 'room')
  await settled()
  return { socket, next }
}

it('rejoins a room only once the server closed it', async () => {
  const { socket, next } = await leftRoom()
  expect(closeFrames(socket, 'room')).toBe(1)
  expect(providerMap(socket).has('room')).toBe(false)
  expect(authFrames(socket, 'room')).toBe(1)
  serverClosed(socket, 'room')
  await settled()
  expect(providerMap(socket).get('room')).toBe(next)
  expect(authFrames(socket, 'room')).toBe(2)
})

it('rejoins once the server refused the room that left', async () => {
  const { socket, next } = await leftRoom()
  receive(socket, 'room', (encoder) => {
    encoding.writeVarUint(encoder, MessageType.Auth)
    encoding.writeVarUint(encoder, 1)
    encoding.writeVarString(encoder, 'permission-denied')
  })
  expect(providerMap(socket).get('room')).toBe(next)
})

it('rejoins once the socket closed', async () => {
  const { socket, next } = await leftRoom()
  socket.onClose({ event: new CloseEvent('close', { code: 1006 }) })
  expect(providerMap(socket).get('room')).toBe(next)
})

it('stays out of a room it left before it had joined', () => {
  const socket = connectStubSocket(createStubSocket())
  createAttachedProvider(socket, 'room').detach()
  const next = createAttachedProvider(socket, 'room')
  expect(closeFrames(socket, 'room')).toBe(0)
  expect(providerMap(socket).get('room')).toBe(next)
})
