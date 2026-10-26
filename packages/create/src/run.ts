import { spawnSync } from 'node:child_process'

export interface RunOptions {
  cwd: string
  input?: string
  capture?: boolean
}

interface RunResult {
  status: number
  stdout: string
  stderr: string
}

export type Runner = (
  command: string,
  args: string[],
  options: RunOptions,
) => RunResult

export const runCommand: Runner = (command, args, { cwd, input, capture }) => {
  const output = capture ? 'pipe' : 'inherit'
  const result = spawnSync(command, args, {
    cwd,
    input,
    encoding: 'utf8',
    stdio: [input === undefined ? 'ignore' : 'pipe', output, output],
  })
  if (result.error) throw result.error
  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  }
}

export function runChecked(
  run: Runner,
  command: string,
  args: string[],
  options: RunOptions,
) {
  const result = run(command, args, options)
  if (result.status !== 0) {
    const detail = result.stderr.trim()
    throw new Error(
      `${command} ${args.join(' ')} failed with exit code ${result.status}${detail && `:\n${detail}`}`,
    )
  }
  return result
}
