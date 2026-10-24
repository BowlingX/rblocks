import { describe, expect, it } from 'vitest'

import {
  MAX_AWARENESS_NAME_LENGTH,
  MAX_VIA_LENGTH,
} from '#sync/awareness-user.js'

import { awarenessOf } from './__tests__/awareness.js'
import { computeRemoteParticipants, NO_PARTICIPANTS } from './participants.js'

describe('computeRemoteParticipants', () => {
  it('lists remote users sorted by client id', () => {
    const awareness = awarenessOf([
      [3, { user: { name: 'Grace', color: '#222222' } }],
      [2, { user: { name: 'Ada', color: '#111111' } }],
    ])

    expect(computeRemoteParticipants(awareness)).toEqual([
      { clientId: 2, name: 'Ada', color: '#111111' },
      { clientId: 3, name: 'Grace', color: '#222222' },
    ])
  })

  it('skips the local client and invalid users', () => {
    const awareness = awarenessOf([
      [1, { user: { name: 'Me', color: '#000000' } }],
      [2, {}],
      [3, { user: { name: 42, color: '#111111' } }],
    ])

    expect(computeRemoteParticipants(awareness)).toBe(NO_PARTICIPANTS)
  })

  it('carries agent identity through, trimming and capping the client name', () => {
    const awareness = awarenessOf([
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

    const [claude, long, unnamed] = computeRemoteParticipants(awareness)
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

  it('keeps a machine client as its own actor and drops any client name it sends', () => {
    const awareness = awarenessOf([
      [
        2,
        {
          user: {
            name: 'Nightly importer',
            color: '#111111',
            kind: 'machine',
            via: 'Spoofed',
          },
        },
      ],
    ])

    expect(computeRemoteParticipants(awareness)).toEqual([
      {
        clientId: 2,
        name: 'Nightly importer',
        color: '#111111',
        kind: 'machine',
      },
    ])
  })

  it('skips a user with an overlong name', () => {
    const awareness = awarenessOf([
      [
        2,
        {
          user: {
            name: 'x'.repeat(MAX_AWARENESS_NAME_LENGTH + 1),
            color: '#111111',
          },
        },
      ],
    ])

    expect(computeRemoteParticipants(awareness)).toBe(NO_PARTICIPANTS)
  })

  it('drops malformed optional fields instead of the user', () => {
    const awareness = awarenessOf([
      [
        2,
        {
          user: {
            name: 'Ada',
            color: '#111111',
            kind: 'agent',
            via: 42,
            avatar: 'not-an-id',
          },
        },
      ],
    ])

    expect(computeRemoteParticipants(awareness, 'https://a/avatars/')).toEqual([
      { clientId: 2, name: 'Ada', color: '#111111', kind: 'agent' },
    ])
  })

  it('ignores kind and via unless the participant is an agent', () => {
    const awareness = awarenessOf([
      [
        2,
        {
          user: { name: 'Ada', color: '#111111', kind: 'human', via: 'Spoof' },
        },
      ],
    ])

    expect(computeRemoteParticipants(awareness)).toEqual([
      { clientId: 2, name: 'Ada', color: '#111111' },
    ])
  })

  it('keeps a human and an agent for the same user apart', () => {
    const awareness = awarenessOf([
      [2, { user: { name: 'Ada', color: '#111111' } }],
      [
        3,
        {
          user: { name: 'Ada', color: '#111111', kind: 'agent', via: 'Claude' },
        },
      ],
    ])

    expect(computeRemoteParticipants(awareness)).toHaveLength(2)
  })

  it('dedupes multiple tabs of the same user keeping the lowest client id', () => {
    const awareness = awarenessOf([
      [5, { user: { name: 'Ada', color: '#111111' } }],
      [2, { user: { name: 'Ada', color: '#111111' } }],
      [4, { user: { name: 'Ada', color: '#333333' } }],
    ])

    expect(computeRemoteParticipants(awareness)).toEqual([
      { clientId: 2, name: 'Ada', color: '#111111' },
      { clientId: 4, name: 'Ada', color: '#333333' },
    ])
  })
})

describe('computeRemoteParticipants pictures', () => {
  const avatarBase = 'https://api.example.com/api/avatars/'
  const pictureId = '0199c0de-0000-7000-8000-000000000001'

  it('builds pictures from ids under the avatar base only', () => {
    const avatars = [
      pictureId,
      'https://tracker.example.net/pixel.png',
      `../auth/sign-out`,
    ]
    const awareness = awarenessOf(
      avatars.map(
        (avatar, index) =>
          [
            index + 2,
            { user: { name: `User ${index}`, color: '#111111', avatar } },
          ] as const,
      ),
    )

    expect(
      computeRemoteParticipants(awareness, avatarBase).map((p) => p.image),
    ).toEqual([`${avatarBase}${pictureId}`, undefined, undefined])
    expect(computeRemoteParticipants(awareness).map((p) => p.image)).toEqual([
      undefined,
      undefined,
      undefined,
    ])
  })
})
