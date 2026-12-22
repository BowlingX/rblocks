import { once } from 'node:events'
import { expect, test } from 'vitest'
import { WebSocket } from 'ws'

import { MAX_BODY_BYTES } from '#lib/body-limit.js'

import { setup, signedInUser } from '../helpers/utils.js'
import { startWsServer, upgradeOutcome } from '../helpers/ws.js'

setup()

const PATH = '/api/graphql'

test.each([
  ['is no GraphQL message', 'hello'],
  ['is larger than a request may be', 'x'.repeat(MAX_BODY_BYTES + 1)],
])('closes only the socket whose message %s', async (_reason, message) => {
  const { headers } = await signedInUser('socket')
  const cookies = Object.fromEntries(headers.entries())
  await using server = await startWsServer()
  const socket = new WebSocket(
    `ws://127.0.0.1:${server.port}${PATH}`,
    'graphql-transport-ws',
    { headers: cookies },
  )
  await once(socket, 'open')

  socket.send(message)

  const [code] = await once(socket, 'close')
  expect(code).toBe(4400)
  expect(await upgradeOutcome(server.port, cookies, PATH)).toBe('open')
})
