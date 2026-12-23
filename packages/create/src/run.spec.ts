import { mkdtempSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { expect, onTestFinished, test, vi } from 'vitest'

import { runChecked, runCommand } from './run.ts'

const cwd = realpathSync(mkdtempSync(`${tmpdir()}/run-`))

const node = (script: string) => ['-e', script]

function watchErrors() {
  const write = vi.spyOn(process.stderr, 'write').mockReturnValue(true)
  onTestFinished(() => write.mockRestore())
  return write
}

test('runCommand runs in the directory and captures what the command prints', () => {
  const script = 'process.stdout.write(process.cwd())'
  expect(
    runCommand(process.execPath, node(script), { cwd, capture: true }),
  ).toEqual({ status: 0, stdout: cwd, stderr: '' })
})

test('runCommand hands the input to the command', () => {
  const script = 'process.stdin.pipe(process.stdout)'
  const options = { cwd, capture: true, input: 'secret' }
  expect(runCommand(process.execPath, node(script), options).stdout).toBe(
    'secret',
  )
})

test('runCommand shows held back errors once the command ended', () => {
  const write = watchErrors()
  const script = 'process.stderr.write("no space left"); process.exitCode = 3'
  expect(
    runCommand(process.execPath, node(script), { cwd, captureErrors: true }),
  ).toEqual({ status: 3, stdout: '', stderr: 'no space left' })
  expect(write).toHaveBeenCalledWith('no space left')
})

test('runCommand counts a command that a signal ended as failed', () => {
  const script = 'process.kill(process.pid, "SIGKILL")'
  expect(runCommand(process.execPath, node(script), { cwd }).status).toBe(1)
})

test('runCommand throws when the command is missing', () => {
  expect(() => runCommand(`${cwd}/missing`, [], { cwd })).toThrow('ENOENT')
})

test('runChecked tells why the command failed', () => {
  watchErrors()
  const script = 'console.error("no space left"); process.exitCode = 2'
  expect(() =>
    runChecked(runCommand, process.execPath, node(script), {
      cwd,
      captureErrors: true,
    }),
  ).toThrow(/failed with exit code 2:\nno space left$/u)
})
