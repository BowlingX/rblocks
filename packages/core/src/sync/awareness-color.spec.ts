import { describe, expect, it } from 'vitest'

import {
  FALLBACK_AWARENESS_COLOR,
  collabColor,
  isAwarenessColor,
  isAwarenessUser,
  MAX_AWARENESS_NAME_LENGTH,
  MAX_VIA_LENGTH,
  parseAwarenessUser,
} from './awareness-user.js'

const INJECTED = '#000; background-image: url(https://evil.example/x)'

describe('isAwarenessColor', () => {
  it.each(['#abcdef', '#ABCDEF', '#000000'])('accepts %s', (color) => {
    expect(isAwarenessColor(color)).toBe(true)
  })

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
  ])('rejects %j', (color) => {
    expect(isAwarenessColor(color)).toBe(false)
  })
})

describe('collabColor', () => {
  it('keeps a valid color and falls back otherwise', () => {
    expect(collabColor({ color: '#123456' })).toBe('#123456')
    expect(collabColor({ color: INJECTED })).toBe(FALLBACK_AWARENESS_COLOR)
    expect(collabColor({})).toBe(FALLBACK_AWARENESS_COLOR)
  })
})

describe('isAwarenessUser', () => {
  it('requires a string name and a 6-digit hex color', () => {
    expect(isAwarenessUser({ name: 'A', color: '#7C3AED' })).toBe(true)
    expect(isAwarenessUser({ name: 'A', color: INJECTED })).toBe(false)
    expect(isAwarenessUser({ name: 'A', color: '#abc' })).toBe(false)
    expect(isAwarenessUser({ name: {}, color: '#7c3aed' })).toBe(false)
    expect(isAwarenessUser(null)).toBe(false)
  })
})

describe('parseAwarenessUser', () => {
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

  it('rejects an overlong name and an invalid color', () => {
    expect(
      parseAwarenessUser({
        name: 'x'.repeat(MAX_AWARENESS_NAME_LENGTH + 1),
        color: '#abcdef',
      }),
    ).toBeNull()
    expect(parseAwarenessUser({ name: 'Ada', color: INJECTED })).toBeNull()
    expect(parseAwarenessUser(null)).toBeNull()
  })
})
