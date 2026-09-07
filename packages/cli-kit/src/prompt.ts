import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'

import { UsageError } from './usage.ts'

const ESC = String.fromCodePoint(27)
const CTRL_C = String.fromCodePoint(3)
const CTRL_D = String.fromCodePoint(4)
const DEL = String.fromCodePoint(127)

export interface Io {
  input: NodeJS.ReadStream
  output: NodeJS.WriteStream
}

const processIo = (): Io => ({
  input: process.stdin,
  output: process.stdout,
})

export function isInteractive(io: Io = processIo()): boolean {
  return Boolean(io.input.isTTY && io.output.isTTY)
}

export async function promptText(
  label: string,
  defaultValue?: string,
  io: Io = processIo(),
): Promise<string> {
  const rl = createInterface({ input: io.input, output: io.output })
  rl.on('SIGINT', () => {
    rl.close()
    io.output.write('\n')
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

export async function promptYesNo(
  label: string,
  io: Io = processIo(),
): Promise<boolean> {
  const answer = await promptText(`${label} [y/N]`, 'n', io)
  return /^y(?:es)?$/iu.test(answer)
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

export interface ChunkOutcome {
  action: 'interrupt' | 'submit' | 'pending'
  value: string
  rest: string
}

export function applyChunk(value: string, chunk: string): ChunkOutcome {
  const chars = [...chunk]
  let current = value
  for (const [index, char] of chars.entries()) {
    const key = applyKeystroke(current, char)
    if (key.action !== 'edit') {
      return {
        action: key.action,
        value: current,
        rest: chars.slice(index + 1).join(''),
      }
    }
    current = key.value
  }
  return { action: 'pending', value: current, rest: '' }
}

function leaveRawMode(io: Io) {
  io.input.setRawMode(false)
  io.input.pause()
  io.output.write('\n')
}

function readHiddenLine(io: Io) {
  return new Promise<string>((resolve) => {
    let value = ''
    const onData = (chunk: string) => {
      if (chunk.startsWith(ESC)) return
      const outcome = applyChunk(value, chunk)
      value = outcome.value
      if (outcome.action === 'interrupt') {
        leaveRawMode(io)
        process.exit(130)
      }
      if (outcome.action === 'submit') {
        io.input.off('data', onData)
        io.input.pause()
        if (outcome.rest) io.input.unshift(outcome.rest)
        resolve(value)
      }
    }
    io.input.on('data', onData)
  })
}

export async function promptHidden(
  label: string,
  io: Io = processIo(),
): Promise<string> {
  if (!isInteractive(io)) {
    throw new UsageError(`Cannot prompt for ${label}: stdin is not a TTY`)
  }
  io.output.write(`${label}: `)
  io.input.setEncoding('utf8')
  io.input.setRawMode(true)
  io.input.resume()
  try {
    return await readHiddenLine(io)
  } finally {
    leaveRawMode(io)
  }
}

export type SecretCheck = (value: string) => string | null

export const nonEmpty: SecretCheck = (value) =>
  value.length === 0 ? 'Value must not be empty' : null

export function promptSecretTwice(
  label: string,
  check: SecretCheck = nonEmpty,
  io: Io = processIo(),
): Promise<string> {
  return promptSecretAttempt(label, check, io, 3)
}

async function promptSecretAttempt(
  label: string,
  check: SecretCheck,
  io: Io,
  attemptsLeft: number,
): Promise<string> {
  if (attemptsLeft === 0) {
    throw new UsageError('Aborted after 3 failed attempts')
  }
  const first = await promptHidden(label, io)
  const problem = check(first)
  if (problem) {
    process.stderr.write(`${problem}\n`)
    return promptSecretAttempt(label, check, io, attemptsLeft - 1)
  }
  const second = await promptHidden(`${label} (repeat)`, io)
  if (first === second) return first
  process.stderr.write('Values do not match, try again\n')
  return promptSecretAttempt(label, check, io, attemptsLeft - 1)
}

export function readStdin(): string {
  return readFileSync(0, 'utf8').replace(/\r?\n$/u, '')
}
