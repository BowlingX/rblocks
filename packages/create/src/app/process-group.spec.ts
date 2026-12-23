import { expect, test } from 'vitest'

import type { Report } from '../report.ts'

import { launch } from './process-group.ts'

const cwd = process.cwd()
const node = process.execPath

test('launch passes output, reports and the exit code on', async () => {
  const output: string[] = []
  const reports: Report[] = []
  const script = `console.log(process.env.GREETING); process.send({ type: 'failed', message: 'x' }); process.exitCode = 3`
  const { exited } = launch({
    command: node,
    args: ['-e', script],
    cwd,
    env: { GREETING: 'hello' },
    onOutput: (text) => output.push(text),
    onReport: (report) => reports.push(report),
  })
  expect(await exited).toBe(3)
  expect(output.join('')).toBe('hello\n')
  expect(reports).toEqual([{ type: 'failed', message: 'x' }])
})

test('stop ends what the command started, too', async () => {
  const output: string[] = []
  const script = `const { spawn } = require('node:child_process'); const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' }); console.log(child.pid); setInterval(() => {}, 1000)`
  const { stop } = launch({
    command: node,
    args: ['-e', script],
    cwd,
    onOutput: (text) => output.push(text),
  })
  await expect.poll(() => output.join('')).toMatch(/\d+\n/u)
  await stop()
  const grandchild = Number(output.join(''))
  await expect
    .poll(() => {
      try {
        return process.kill(grandchild, 0)
      } catch {
        return false
      }
    })
    .toBe(false)
})

test('a missing command counts as failed', async () => {
  const output: string[] = []
  const { exited } = launch({
    command: 'no-such-command',
    args: [],
    cwd,
    onOutput: (text) => output.push(text),
  })
  expect(await exited).toBe(1)
  expect(output.join('')).toContain('no-such-command')
})
