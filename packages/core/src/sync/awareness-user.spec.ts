import { describe, expect, it } from 'vitest'

import {
  colorForUser,
  parseAwarenessUser,
  SESSION_COLOR,
} from './awareness-user.js'

const HEX_COLOR = /^#[0-9a-f]{6}$/u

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
