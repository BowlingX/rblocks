import { type Connection, Document } from '@hocuspocus/server'
import { expect, onTestFinished, test } from 'vitest'

import { moveAwarenessOwnership } from '#hocuspocus/awareness-ownership.js'

const CLIENT_ID = 7

function documentWith(...connections: Connection[]) {
  const document = new Document('doc-1')
  for (const connection of connections) document.addConnection(connection)
  onTestFinished(() => {
    for (const connection of connections) document.removeConnection(connection)
    document.destroy()
  })
  return document
}

test('gives a client to the connection that sent its state', () => {
  const stale = {} as Connection
  const live = {} as Connection
  const document = documentWith(stale, live)
  document.getClients(stale).add(CLIENT_ID)

  moveAwarenessOwnership({ connection: live, document, updated: [CLIENT_ID] })

  expect(document.getClients(stale).has(CLIENT_ID)).toBe(false)
  expect(document.getClients(live).has(CLIENT_ID)).toBe(true)
})

test('leaves no local connection owning a client whose state another instance relayed', () => {
  const stale = {} as Connection
  const document = documentWith(stale)
  document.getClients(stale).add(CLIENT_ID)

  moveAwarenessOwnership({
    connection: undefined,
    document,
    updated: [CLIENT_ID],
  })

  expect(document.getClients(stale).has(CLIENT_ID)).toBe(false)
})
