import { createVirtualAwareness } from '@rblocks/core/internal/editor/virtual-room/virtual-awareness.js'
import {
  CLIENT_GROUP_FIELD,
  ownClients,
} from '@rblocks/core/internal/sync/client-group.js'
import { expect, it } from 'vitest'

import { nameClientGroup } from './client-group.js'

it('names the local client after its group until stopped, also after its state is replaced', () => {
  const awareness = createVirtualAwareness(1)
  const stop = nameClientGroup(awareness, 'editor')
  expect(awareness.getLocalState()).toEqual({ [CLIENT_GROUP_FIELD]: 'editor' })
  awareness.setLocalState({ user: 'me' })
  expect(awareness.getLocalState()).toEqual({
    user: 'me',
    [CLIENT_GROUP_FIELD]: 'editor',
  })
  stop()
  expect(ownClients(awareness)(2, { [CLIENT_GROUP_FIELD]: 'editor' })).toBe(
    false,
  )
  awareness.setLocalState({ user: 'me' })
  expect(awareness.getLocalState()).toEqual({ user: 'me' })
})
