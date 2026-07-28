import { describe, expect, it } from 'vitest'

import { MAX_VIA_LENGTH } from '#sync/awareness-user.js'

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

  it('carries agent identity through, trimming and capping the client name', () => {
    const states = new Map<number, PresenceAwarenessState>([
      [
        2,
        {
          user: {
            name: 'Ada',
            color: '#111111',
            kind: 'agent',
            via: '  Claude Code  ',
          },
        },
      ],
      [
        3,
        {
          user: {
            name: 'Ada',
            color: '#111111',
            kind: 'agent',
            via: 'x'.repeat(200),
          },
        },
      ],
      [4, { user: { name: 'Ada', color: '#111111', kind: 'agent' } }],
    ])

    const [claude, long, unnamed] = computeRemoteParticipants(
      makeAwareness(states),
    )
    expect(claude).toEqual({
      clientId: 2,
      name: 'Ada',
      color: '#111111',
      kind: 'agent',
      via: 'Claude Code',
    })
    expect(long?.via).toHaveLength(MAX_VIA_LENGTH)
    expect(unnamed).not.toHaveProperty('via')
  })

  it('ignores kind and via unless the participant is an agent', () => {
    const states = new Map<number, PresenceAwarenessState>([
      [
        2,
        {
          user: { name: 'Ada', color: '#111111', kind: 'human', via: 'Spoof' },
        },
      ],
    ])

    expect(computeRemoteParticipants(makeAwareness(states))).toEqual([
      { clientId: 2, name: 'Ada', color: '#111111' },
    ])
  })

  it('keeps a human and an agent for the same user apart', () => {
    const states = new Map<number, PresenceAwarenessState>([
      [2, { user: { name: 'Ada', color: '#111111' } }],
      [
        3,
        {
          user: { name: 'Ada', color: '#111111', kind: 'agent', via: 'Claude' },
        },
      ],
    ])

    expect(computeRemoteParticipants(makeAwareness(states))).toHaveLength(2)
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

  it('detects a change of agent identity', () => {
    const agent = { ...ada, kind: 'agent' as const, via: 'Claude' }
    expect(sameRemoteParticipants([ada], [agent])).toBe(false)
    expect(sameRemoteParticipants([agent], [{ ...agent, via: 'Other' }])).toBe(
      false,
    )
    expect(sameRemoteParticipants([agent], [{ ...agent }])).toBe(true)
  })
})
