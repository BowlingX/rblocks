import { describe, expect, it } from 'vitest'

import {
  FALLBACK_AWARENESS_COLOR,
  collabColor,
  isAwarenessColor,
  isAwarenessUser,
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
