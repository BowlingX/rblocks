import { describe, expect, it } from 'vitest'

import { agentAwarenessUser } from './awareness.js'

describe('agentAwarenessUser', () => {
  it('shows a machine client under its own name, without a client it acts through', () => {
    const user = agentAwarenessUser({
      userName: 'Nightly importer',
      clientId: 'importer',
      clientName: 'Nightly importer',
      machine: true,
    })

    expect(user).toEqual({
      name: 'Nightly importer',
      color: expect.any(String),
      kind: 'machine',
    })
  })

  it('names the client an agent acts through', () => {
    expect(
      agentAwarenessUser({
        userName: 'Ada',
        clientId: 'claude',
        clientName: ' Claude ',
      }),
    ).toMatchObject({ name: 'Ada', kind: 'agent', via: 'Claude' })
  })
})
