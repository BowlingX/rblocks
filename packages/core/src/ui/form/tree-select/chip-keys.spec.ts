import { describe, expect, it } from 'vitest'

import { getChipKeyAction, getTriggerKeyAction } from './chip-keys.js'

describe('getChipKeyAction', () => {
  it('walks between chips and leaves to the trigger at both ends', () => {
    expect(getChipKeyAction('ArrowLeft', 1, 3, 'ltr', true)).toEqual({
      type: 'focus',
      target: 0,
    })
    expect(getChipKeyAction('ArrowLeft', 0, 3, 'ltr', true)).toEqual({
      type: 'focus',
      target: null,
    })
    expect(getChipKeyAction('ArrowRight', 2, 3, 'ltr', true)).toEqual({
      type: 'focus',
      target: null,
    })
  })

  it('mirrors the arrows in rtl', () => {
    expect(getChipKeyAction('ArrowRight', 1, 3, 'rtl', true)).toEqual({
      type: 'focus',
      target: 0,
    })
  })

  it('removes a chip and focuses its next, else previous, neighbour', () => {
    expect(getChipKeyAction('Backspace', 0, 3, 'ltr', true)).toEqual({
      type: 'remove',
      index: 0,
      target: 1,
    })
    expect(getChipKeyAction('Delete', 2, 3, 'ltr', true)).toEqual({
      type: 'remove',
      index: 2,
      target: 1,
    })
    expect(getChipKeyAction('Backspace', 0, 1, 'ltr', true)).toEqual({
      type: 'remove',
      index: 0,
      target: null,
    })
    expect(getChipKeyAction('Backspace', 0, 1, 'ltr', false)).toBeNull()
  })

  it('returns to the trigger on Enter or Space and opens on vertical arrows', () => {
    expect(getChipKeyAction('Enter', 1, 3, 'ltr', true)).toEqual({
      type: 'focus',
      target: null,
    })
    expect(getChipKeyAction('ArrowDown', 1, 3, 'ltr', true)).toEqual({
      type: 'open',
    })
    expect(getChipKeyAction('a', 1, 3, 'ltr', true)).toBeNull()
  })
})

describe('getTriggerKeyAction', () => {
  it('opens on vertical arrows, even without chips', () => {
    expect(getTriggerKeyAction('ArrowUp', 0, 'ltr', true)).toEqual({
      type: 'open',
    })
  })

  it('reaches the last chip and removes it with Backspace', () => {
    expect(getTriggerKeyAction('ArrowLeft', 2, 'ltr', true)).toEqual({
      type: 'focus',
      target: 1,
    })
    expect(getTriggerKeyAction('Backspace', 2, 'ltr', true)).toEqual({
      type: 'remove',
      index: 1,
      target: null,
    })
    expect(getTriggerKeyAction('Backspace', 2, 'ltr', false)).toBeNull()
    expect(getTriggerKeyAction('ArrowLeft', 0, 'ltr', true)).toBeNull()
  })
})
