import { createVirtualAwareness } from '@rblocks/core/internal/editor/virtual-room/virtual-awareness.js'
import { expect, it } from 'vitest'

import { NO_USERS, presenceUsers } from './presence-users.js'

const AVATAR = '0b4f5c4e-7f3a-4d55-9a57-3c4b0c2d1e6f'

it('lists the other users with their pictures and what they edit in the document', () => {
  const awareness = createVirtualAwareness(1)
  awareness.setLocalStateField('user', { name: 'Me', color: '#123456' })
  awareness.setRemoteState(9, {
    user: { name: 'Bot', color: '#00aa00', kind: 'agent', via: 'Claude' },
    editing: { doc: 'symbol-1', targets: [{ node: 'n3' }] },
  })
  awareness.setRemoteState(4, {
    user: { name: 'Ada', color: '#aa3355', avatar: AVATAR },
    editing: {
      doc: 'root',
      targets: [{ node: 'n1' }, { node: 'n2', path: 'title' }],
    },
  })
  awareness.setRemoteState(5, { user: { name: 'Broken' } })

  expect(presenceUsers(awareness, 'root', 'https://cms.test/avatars/')).toEqual(
    [
      {
        clientId: 4,
        name: 'Ada',
        color: '#aa3355',
        avatarUrl: `https://cms.test/avatars/${AVATAR}`,
        editing: [
          { nodeId: 'n1', fieldPath: null },
          { nodeId: 'n2', fieldPath: 'title' },
        ],
      },
      {
        clientId: 9,
        name: 'Bot',
        color: '#00aa00',
        avatarUrl: null,
        kind: 'agent',
        via: 'Claude',
        editing: [],
      },
    ],
  )
  expect(presenceUsers(awareness, 'root', null)[0]?.avatarUrl).toBeNull()
})

it('shares one empty list while nobody else is in the room', () => {
  expect(presenceUsers(createVirtualAwareness(1), 'root', null)).toBe(NO_USERS)
})
