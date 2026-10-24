import { describe, expect, it } from 'vitest'

import {
  colorForUser,
  MAX_AWARENESS_NAME_LENGTH,
  MAX_VIA_LENGTH,
  parseAwarenessUser,
  SESSION_COLOR,
} from './awareness-user.js'

const HEX_COLOR = /^#[0-9a-f]{6}$/u

const INJECTED = '#000; background-image: url(https://evil.example/x)'

describe('colorForUser', () => {
  it('produces a 6-digit hex color', () => {
    expect(colorForUser('user-1')).toMatch(HEX_COLOR)
    expect(colorForUser('')).toMatch(HEX_COLOR)
  })

  it('is deterministic for the same user id', () => {
    const id = 'e7b8f9a0-1234-4abc-8def-1234567890ab'
    expect(colorForUser(id)).toBe(colorForUser(id))
  })

  it('spreads different user ids across hues', () => {
    const colors = new Set(
      ['user-a', 'user-b', 'user-c', 'user-d'].map(colorForUser),
    )
    expect(colors.size).toBeGreaterThan(1)
  })
})

describe('SESSION_COLOR', () => {
  it('is a 6-digit hex color', () => {
    expect(SESSION_COLOR).toMatch(HEX_COLOR)
  })
})

describe('parseAwarenessUser', () => {
  it.each(['#abcdef', '#ABCDEF', '#000000'])(
    'accepts the color %s',
    (color) => {
      expect(parseAwarenessUser({ name: 'A', color })).not.toBeNull()
    },
  )

  it.each([
    '#abc',
    INJECTED,
    'rgb(0, 0, 0)',
    'var(--x)',
    'red',
    '',
    42,
    null,
    undefined,
  ])('rejects the color %j, so no raw wire string reaches a style', (color) => {
    expect(parseAwarenessUser({ name: 'A', color })).toBeNull()
  })

  it('returns only the known fields, normalized', () => {
    expect(
      parseAwarenessUser({
        name: 'Ada',
        color: '#ABCDEF',
        kind: 'agent',
        via: `  ${'x'.repeat(MAX_VIA_LENGTH + 10)}  `,
        avatar: '6f1a2b3c-4d5e-4f60-8a9b-0c1d2e3f4a5b',
        extra: 'dropped',
      }),
    ).toEqual({
      name: 'Ada',
      color: '#ABCDEF',
      kind: 'agent',
      via: 'x'.repeat(MAX_VIA_LENGTH),
      avatar: '6f1a2b3c-4d5e-4f60-8a9b-0c1d2e3f4a5b',
    })
  })

  it('treats a blank via and an unknown kind or avatar as absent', () => {
    expect(
      parseAwarenessUser({
        name: 'Ada',
        color: '#abcdef',
        kind: 'bot',
        via: '   ',
        avatar: 'not-an-id',
      }),
    ).toEqual({ name: 'Ada', color: '#abcdef' })
  })

  it('requires a string name within the length limit', () => {
    expect(
      parseAwarenessUser({
        name: 'x'.repeat(MAX_AWARENESS_NAME_LENGTH + 1),
        color: '#abcdef',
      }),
    ).toBeNull()
    expect(parseAwarenessUser({ name: {}, color: '#7c3aed' })).toBeNull()
    expect(parseAwarenessUser(null)).toBeNull()
  })

  it('parses each wire object once and shares the frozen result', () => {
    const wire = { name: 'Ada', color: '#112233', via: '  Claude  ' }

    const first = parseAwarenessUser(wire)

    expect(first).toEqual({ name: 'Ada', color: '#112233', via: 'Claude' })
    expect(parseAwarenessUser(wire)).toBe(first)
    expect(Object.isFrozen(first)).toBe(true)
    expect(parseAwarenessUser({ ...wire })).not.toBe(first)
  })

  it('remembers a user that cannot be shown', () => {
    const wire = { name: 'Ada', color: 'red' }

    expect(parseAwarenessUser(wire)).toBeNull()
    expect(parseAwarenessUser(wire)).toBeNull()
    expect(parseAwarenessUser('Ada')).toBeNull()
  })
})
