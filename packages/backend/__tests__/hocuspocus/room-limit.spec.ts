import type { Pool } from 'pg'

import { expect, test } from 'vitest'

import { createCollaboration } from '#hocuspocus/instance.js'

const context = {
  userId: 'user-1',
  email: '',
  name: '',
  role: 'user',
  permissions: [],
  clientId: null,
}

test('refuses more rooms on one socket than a page opens, and frees a closed one', async () => {
  const collaboration = createCollaboration({} as Pool)
  const authenticate = (socketId: string, documentName: string) =>
    collaboration.hooks('onAuthenticate', {
      context,
      connectionConfig: { readOnly: false, isAuthenticated: false },
      socketId,
      documentName,
    } as never)

  for (let i = 0; i < 200; i++) await authenticate('socket-a', `doc-${i}`)
  await expect(authenticate('socket-a', 'doc-200')).rejects.toThrow(
    /Too many documents/u,
  )
  await authenticate('socket-b', 'doc-200')

  await collaboration.hooks('onDisconnect', {
    socketId: 'socket-a',
    documentName: 'doc-0',
  } as never)
  await authenticate('socket-a', 'doc-200')
})
