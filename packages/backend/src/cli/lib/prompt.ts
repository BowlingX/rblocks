import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'

import { UsageError } from './usage.js'

const ESC = '\u001B'
const CTRL_C = '\u0003'
const CTRL_D = '\u0004'
const DEL = '\u007F'

export function isInteractive(): boolean {
  return Boolean(process.stdin.isTTY && process.stdout.isTTY)
}

export async function promptText(
  label: string,
  defaultValue?: string,
): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  rl.on('SIGINT', () => {
    rl.close()
    process.stdout.write('\n')
    process.exit(130)
  })
  try {
    const suffix = defaultValue ? ` [${defaultValue}]` : ''
    const answer = (await rl.question(`${label}${suffix}: `)).trim()
    return answer || defaultValue || ''
  } finally {
    rl.close()
  }
}

export type Keystroke =
  | { action: 'interrupt' }
  | { action: 'submit' }
  | { action: 'edit'; value: string }

export function applyKeystroke(value: string, char: string): Keystroke {
  if (char === CTRL_C) return { action: 'interrupt' }
  if (char === '\r' || char === '\n' || char === CTRL_D) {
    return { action: 'submit' }
  }
  if (char === DEL || char === '\b') {
    return { action: 'edit', value: value.slice(0, -1) }
  }
  if (char >= ' ') return { action: 'edit', value: value + char }
  return { action: 'edit', value }
}

export async function promptHidden(label: string): Promise<string> {
  if (!isInteractive()) {
    throw new UsageError(`Cannot prompt for ${label}: stdin is not a TTY`)
  }
  const stdin = process.stdin
  const restore = () => {
    stdin.setRawMode(false)
    stdin.pause()
    process.stdout.write('\n')
  }
  process.stdout.write(`${label}: `)
  stdin.setEncoding('utf8')
  stdin.setRawMode(true)
  stdin.resume()
  try {
    return await new Promise<string>((resolve) => {
      let value = ''
      const onData = (chunk: string) => {
        if (chunk.startsWith(ESC)) return
        for (const char of chunk) {
          const key = applyKeystroke(value, char)
          if (key.action === 'interrupt') {
            restore()
            process.exit(130)
          } else if (key.action === 'submit') {
            stdin.off('data', onData)
            resolve(value)
            return
          } else {
            value = key.value
          }
        }
      }
      stdin.on('data', onData)
    })
  } finally {
    restore()
  }
}

export function promptSecretTwice(label: string): Promise<string> {
  return promptSecretAttempt(label, 3)
}

async function promptSecretAttempt(
  label: string,
  attemptsLeft: number,
): Promise<string> {
  if (attemptsLeft === 0) {
    throw new UsageError('Aborted after 3 failed attempts')
  }
  const first = await promptHidden(label)
  if (first.length === 0) {
    process.stderr.write('Value must not be empty\n')
    return promptSecretAttempt(label, attemptsLeft - 1)
  }
  const second = await promptHidden(`${label} (repeat)`)
  if (first === second) {
    return first
  }
  process.stderr.write('Values do not match, try again\n')
  return promptSecretAttempt(label, attemptsLeft - 1)
}

export function readStdin(): string {
  return readFileSync(0, 'utf8').replace(/\r?\n$/u, '')
}
