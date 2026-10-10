import { describe, expect, it } from 'vitest'

import { getChipKeyAction, getTriggerKeyAction } from './chip-keys.js'

describe('getChipKeyAction', () => {
  it.each([
    ['ArrowLeft', 0, 'ltr', true, { type: 'focus', target: null }],
    ['ArrowRight', 2, 'ltr', true, { type: 'focus', target: null }],
    ['ArrowRight', 1, 'rtl', true, { type: 'focus', target: 0 }],
    ['Delete', 0, 'ltr', true, { type: 'remove', index: 0, target: 1 }],
    ['Backspace', 2, 'ltr', false, null],
    ['Enter', 1, 'ltr', true, { type: 'focus', target: null }],
    ['ArrowDown', 1, 'ltr', true, { type: 'open' }],
    ['a', 1, 'ltr', true, null],
  ] as const)(
    '%s on chip %i of 3 (%s)',
    (key, index, direction, removable, expected) => {
      expect(getChipKeyAction(key, index, 3, direction, removable)).toEqual(
        expected,
      )
    },
  )
})

describe('getTriggerKeyAction', () => {
  it.each([
    ['ArrowUp', 0, true, { type: 'open' }],
    ['ArrowLeft', 0, true, null],
    ['Backspace', 2, false, null],
  ] as const)('%s with %i chips', (key, count, removable, expected) => {
    expect(getTriggerKeyAction(key, count, 'ltr', removable)).toEqual(expected)
  })
})
