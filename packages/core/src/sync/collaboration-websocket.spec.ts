import { MessageType } from '@hocuspocus/provider'
import * as encoding from 'lib0/encoding'
import { expect, it } from 'vitest'
import * as Y from 'yjs'

import {
  authAddresses,
  closeFrames,
  connectStubSocket,
  createStubSocket,
  frameTypes,
  providerMap,
  receive,
} from './__tests__/collaboration-test-utils.js'
import { SessionProvider } from './session-provider.js'

const settled = () => new Promise((resolve) => setTimeout(resolve))

function joining(socket = connectStubSocket(createStubSocket())) {
  const document = new Y.Doc()
  const provider = new SessionProvider({
    websocketProvider: socket,
    name: 'room',
    document,
  })
  provider.attach()
  return { socket, provider, document }
}

async function joined() {
  const room = joining()
  await settled()
  return room
}

it('leaves a room it asked to join with a Close', async () => {
  const { socket, provider } = await joined()
  expect(authAddresses(socket, 'room')).toEqual([provider.effectiveName])
  provider.detach()
  expect(closeFrames(socket, 'room')).toBe(1)
  expect(providerMap(socket).size).toBe(0)
})

it('leaves a room it has yet to ask for without a word', async () => {
  const { socket, provider } = joining()
  provider.detach()
  await settled()
  expect(authAddresses(socket, 'room')).toEqual([])
  expect(closeFrames(socket, 'room')).toBe(0)
  expect(providerMap(socket).size).toBe(0)
})

it('leaves a room the server refused or closed without a word', async () => {
  const refused = await joined()
  receive(refused.provider, (encoder) => {
    encoding.writeVarUint(encoder, MessageType.Auth)
    encoding.writeVarUint(encoder, 1)
    encoding.writeVarString(encoder, 'permission-denied')
  })
  refused.provider.detach()
  const closed = await joined()
  receive(closed.provider, (encoder) => {
    encoding.writeVarUint(encoder, MessageType.CLOSE)
    encoding.writeVarString(encoder, 'provider_initiated')
  })
  closed.provider.detach()
  expect(closeFrames(refused.socket, 'room')).toBe(0)
  expect(closeFrames(closed.socket, 'room')).toBe(0)
})

it('leaves the rooms of a closed socket without a word', async () => {
  const { socket, provider } = await joined()
  socket.onClose({ event: new CloseEvent('close', { code: 1006 }) })
  provider.detach()
  expect(closeFrames(socket, 'room')).toBe(0)
})

it('asks once for a session it joins again before its first ask went out', async () => {
  const { socket, provider } = joining()
  provider.detach()
  provider.attach()
  await settled()
  expect(authAddresses(socket, 'room')).toEqual([provider.effectiveName])
  expect(frameTypes(socket, 'room')).toEqual([
    MessageType.Auth,
    MessageType.Sync,
    MessageType.Awareness,
  ])
})

it('keeps nothing a room sends while its socket is down', () => {
  const { socket, provider, document } = joining(createStubSocket())
  document.getText('text').insert(0, 'offline')
  provider.setAwarenessField('user', { name: 'Ada' })
  provider.detach()
  connectStubSocket(socket)
  expect(frameTypes(socket, 'room')).toEqual([])
})
