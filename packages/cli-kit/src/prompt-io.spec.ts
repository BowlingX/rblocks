import { PassThrough } from 'node:stream'
import { describe, expect, test } from 'vitest'

import type { Io } from './prompt.ts'

import {
  isInteractive,
  promptHidden,
  promptSecretTwice,
  promptText,
  promptYesNo,
} from './prompt.ts'
import { UsageError } from './usage.ts'

const CTRL_C_FREE_BACKSPACE = String.fromCodePoint(127)

function fakeIo(tty = true) {
  const input = Object.assign(new PassThrough(), {
    isTTY: tty,
    setRawMode: () => input,
  })
  let written = ''
  const output = Object.assign(new PassThrough(), { isTTY: tty })
  output.on('data', (chunk: Buffer) => {
    written += chunk.toString()
  })
  const io = { input, output } as unknown as Io
  return { io, type: (text: string) => input.write(text), text: () => written }
}

describe('prompts with injected streams', () => {
  test('promptText trims the answer and falls back to the default', async () => {
    const { io, type, text } = fakeIo()
    const pending = promptText('Name', 'fallback', io)
    type('\n')
    expect(await pending).toBe('fallback')
    expect(text()).toContain('Name [fallback]: ')
    const { io: second, type: typeSecond } = fakeIo()
    const answered = promptText('Name', undefined, second)
    typeSecond('  jane \n')
    expect(await answered).toBe('jane')
  })

  test('promptYesNo accepts y and yes only', async () => {
    const yes = fakeIo()
    const pending = promptYesNo('Continue', yes.io)
    yes.type('YES\n')
    expect(await pending).toBe(true)
    const no = fakeIo()
    const declined = promptYesNo('Continue', no.io)
    no.type('\n')
    expect(await declined).toBe(false)
  })

  test('promptHidden reads keystrokes without echoing and applies backspace', async () => {
    const { io, type, text } = fakeIo()
    const pending = promptHidden('Password', io)
    type('sec')
    type(`x${CTRL_C_FREE_BACKSPACE}ret\r`)
    expect(await pending).toBe('secret')
    expect(text()).toBe('Password: \n')
  })

  test('promptHidden refuses a non-interactive terminal', async () => {
    const { io } = fakeIo(false)
    await expect(promptHidden('Password', io)).rejects.toThrow(UsageError)
  })

  test('promptSecretTwice retries on mismatch and rejects empty values', async () => {
    const { io, type } = fakeIo()
    const pending = promptSecretTwice('Password', undefined, io)
    type('\r')
    type('one\r')
    type('two\r')
    type('same\r')
    type('same\r')
    expect(await pending).toBe('same')
  })

  test('isInteractive needs both streams to be terminals', () => {
    expect(isInteractive(fakeIo().io)).toBe(true)
    expect(isInteractive(fakeIo(false).io)).toBe(false)
  })
})
