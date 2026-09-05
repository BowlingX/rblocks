import { describe, expect, test } from 'vitest'

import { applyChunk, applyKeystroke, nonEmpty } from './prompt.ts'

const CTRL_A = String.fromCodePoint(1)
const CTRL_C = String.fromCodePoint(3)
const CTRL_D = String.fromCodePoint(4)
const DEL = String.fromCodePoint(127)

describe('applyKeystroke', () => {
  test('appends printable characters', () => {
    expect(applyKeystroke('ab', 'c')).toEqual({ action: 'edit', value: 'abc' })
  })

  test('removes the last character on backspace and delete', () => {
    expect(applyKeystroke('abc', DEL)).toEqual({ action: 'edit', value: 'ab' })
    expect(applyKeystroke('abc', '\b')).toEqual({ action: 'edit', value: 'ab' })
    expect(applyKeystroke('', DEL)).toEqual({ action: 'edit', value: '' })
  })

  test('submits on carriage return, newline, and ctrl-d', () => {
    expect(applyKeystroke('x', '\r')).toEqual({ action: 'submit' })
    expect(applyKeystroke('x', '\n')).toEqual({ action: 'submit' })
    expect(applyKeystroke('x', CTRL_D)).toEqual({ action: 'submit' })
  })

  test('interrupts on ctrl-c', () => {
    expect(applyKeystroke('x', CTRL_C)).toEqual({ action: 'interrupt' })
  })

  test('ignores other control characters', () => {
    expect(applyKeystroke('x', CTRL_A)).toEqual({ action: 'edit', value: 'x' })
  })
})

describe('applyChunk', () => {
  test('folds a chunk of keystrokes until the line is submitted', () => {
    expect(applyChunk('', `ab${DEL}c\rrest`)).toEqual({
      action: 'submit',
      value: 'ac',
      rest: 'rest',
    })
    expect(applyChunk('a', 'b')).toEqual({
      action: 'pending',
      value: 'ab',
      rest: '',
    })
    expect(applyChunk('a', CTRL_C)).toEqual({
      action: 'interrupt',
      value: 'a',
      rest: '',
    })
  })
})

describe('nonEmpty', () => {
  test('rejects empty values only', () => {
    expect(nonEmpty('')).toBe('Value must not be empty')
    expect(nonEmpty('x')).toBeNull()
  })
})
