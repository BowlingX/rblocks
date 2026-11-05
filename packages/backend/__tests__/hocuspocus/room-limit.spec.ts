import type { Pool } from 'pg'

import { MAX_ROOMS_PER_SOCKET } from '@rblocks/core/sync/room-limit'
import { expect, test } from 'vitest'

import { collabContextFromActor } from '#hocuspocus/context.js'
import { createCollaboration } from '#hocuspocus/instance.js'

const context = collabContextFromActor({ id: 'user-1', permissions: null })

function rooms() {
  const collaboration = createCollaboration({} as Pool)
  return {
    authenticate: (requestHeaders: Headers, documentName: string) =>
      collaboration.hooks('onAuthenticate', {
        context,
        connectionConfig: { readOnly: false, isAuthenticated: false },
        requestHeaders,
        documentName,
      } as never),
    disconnect: (requestHeaders: Headers, documentName: string) =>
      collaboration.hooks('onDisconnect', {
        requestHeaders,
        documentName,
      } as never),
  }
}

test('refuses more rooms on one socket than a page opens, and frees a closed one', async () => {
  const { authenticate, disconnect } = rooms()
  const socketA = new Headers()
  const socketB = new Headers()

  for (let i = 0; i < MAX_ROOMS_PER_SOCKET; i++)
    await authenticate(socketA, `doc-${i}`)
  await expect(authenticate(socketA, 'doc-extra')).rejects.toThrow(
    /Too many documents/u,
  )
  await authenticate(socketB, 'doc-extra')

  await disconnect(socketA, 'doc-0')
  await authenticate(socketA, 'doc-extra')
})

test('counts each session of a document, and frees only the one that closes', async () => {
  const { authenticate, disconnect } = rooms()
  const socket = new Headers()

  for (let i = 0; i < MAX_ROOMS_PER_SOCKET - 2; i++)
    await authenticate(socket, `doc-${i}`)
  await authenticate(socket, 'room-a')
  await authenticate(socket, 'room-a')
  await expect(authenticate(socket, 'doc-extra')).rejects.toThrow(
    /Too many documents/u,
  )

  await disconnect(socket, 'room-a')
  await authenticate(socket, 'doc-extra')
  await expect(authenticate(socket, 'doc-more')).rejects.toThrow(
    /Too many documents/u,
  )
})
