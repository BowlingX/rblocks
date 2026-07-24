import { describe, expect, it } from 'vitest'

import type {
  PresenceAwareness,
  PresenceAwarenessState,
} from './pointer-presence.js'

import {
  computeRemoteParticipants,
  NO_PARTICIPANTS,
  sameRemoteParticipants,
} from './participants.js'

function makeAwareness(
  states: Map<number, PresenceAwarenessState>,
  clientID = 1,
) {
  return {
    clientID,
    getLocalState: () => ({}),
    setLocalState: () => {},
    setLocalStateField: () => {},
    getStates: () => states,
    on: () => {},
    off: () => {},
  } satisfies PresenceAwareness
}

describe('computeRemoteParticipants', () => {
  it('lists remote users sorted by client id', () => {
    const states = new Map<number, PresenceAwarenessState>([
      [3, { user: { name: 'Grace', color: '#222222' } }],
      [2, { user: { name: 'Ada', color: '#111111' } }],
    ])

    expect(computeRemoteParticipants(makeAwareness(states))).toEqual([
      { clientId: 2, name: 'Ada', color: '#111111' },
      { clientId: 3, name: 'Grace', color: '#222222' },
    ])
  })

  it('skips the local client and invalid users', () => {
    const states = new Map<number, PresenceAwarenessState>([
      [1, { user: { name: 'Me', color: '#000000' } }],
      [2, {}],
      [3, { user: { name: 42, color: '#111111' } }],
    ])

    expect(computeRemoteParticipants(makeAwareness(states, 1))).toBe(
      NO_PARTICIPANTS,
    )
  })

  it('dedupes multiple tabs of the same user keeping the lowest client id', () => {
    const states = new Map<number, PresenceAwarenessState>([
      [5, { user: { name: 'Ada', color: '#111111' } }],
      [2, { user: { name: 'Ada', color: '#111111' } }],
      [4, { user: { name: 'Ada', color: '#333333' } }],
    ])

    expect(computeRemoteParticipants(makeAwareness(states))).toEqual([
      { clientId: 2, name: 'Ada', color: '#111111' },
      { clientId: 4, name: 'Ada', color: '#333333' },
    ])
  })
})

describe('sameRemoteParticipants', () => {
  const ada = { clientId: 2, name: 'Ada', color: '#111111' }

  it('treats identical content as equal', () => {
    expect(sameRemoteParticipants([ada], [{ ...ada }])).toBe(true)
  })

  it('detects changes in identity and length', () => {
    expect(sameRemoteParticipants([ada], [{ ...ada, color: '#222222' }])).toBe(
      false,
    )
    expect(sameRemoteParticipants([ada], [])).toBe(false)
  })
})
