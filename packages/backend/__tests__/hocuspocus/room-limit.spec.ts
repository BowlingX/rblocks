import type { Pool } from 'pg'

import { MAX_ROOMS_PER_SOCKET } from '@rblocks/core/internal/sync/room-limit.js'
import { expect, test } from 'vitest'

import { collabContextFromActor } from '#hocuspocus/context.js'
import { createCollaboration } from '#hocuspocus/instance.js'

const context = collabContextFromActor({ id: 'user-1', permissions: null })

test('refuses more rooms on one socket than a page opens, and frees a closed one', async () => {
  const collaboration = createCollaboration({} as Pool)
  const socketA = new Headers()
  const socketB = new Headers()
  const authenticate = (requestHeaders: Headers, documentName: string) =>
    collaboration.hooks('onAuthenticate', {
      context,
      connectionConfig: { readOnly: false, isAuthenticated: false },
      requestHeaders,
      documentName,
    } as never)

  for (let i = 0; i < MAX_ROOMS_PER_SOCKET; i++)
    await authenticate(socketA, `doc-${i}`)
  await expect(authenticate(socketA, 'doc-extra')).rejects.toThrow(
    /Too many documents/u,
  )
  await authenticate(socketB, 'doc-extra')

  await collaboration.hooks('onDisconnect', {
    requestHeaders: socketA,
    documentName: 'doc-0',
  } as never)
  await authenticate(socketA, 'doc-extra')
})
