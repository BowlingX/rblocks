import type { ChildProcess } from 'node:child_process'

import { spawn } from 'node:child_process'

import type { Report } from '../report.ts'

const KILL_AFTER_MS = 5000

export interface Launch {
  command: string
  args: string[]
  cwd: string
  env?: Record<string, string>
  onOutput: (text: string) => void
  onReport?: (report: Report) => void
  killAfterMs?: number
}

export interface Running {
  exited: Promise<number>
  stop: () => Promise<number>
}

/** Reaches what outlived the command itself, too. */
function signalGroup({ pid }: ChildProcess, signal: NodeJS.Signals) {
  if (pid === undefined) return
  try {
    process.kill(-pid, signal)
  } catch {
    // The group is gone.
  }
}

/** Starts a command in a process group of its own, so stopping it also stops what it started. */
export function launch(options: Launch): Running {
  const { command, args, cwd, env, onOutput, onReport } = options
  const child = spawn(command, args, {
    cwd,
    env: { ...process.env, ...env },
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe', ...(onReport ? ['ipc' as const] : [])],
  })
  for (const stream of [child.stdout, child.stderr]) {
    stream?.setEncoding('utf8').on('data', onOutput)
  }
  if (onReport) child.on('message', (report) => onReport(report as Report))
  let isOver = false
  const endWithParent = () => signalGroup(child, 'SIGTERM')
  process.once('exit', endWithParent)
  const exited = new Promise<number>((resolve) => {
    child.once('error', (error) => {
      onOutput(`${error.message}\n`)
      resolve(1)
    })
    child.once('close', (code) => resolve(code ?? 1))
  }).finally(() => {
    isOver = true
    process.off('exit', endWithParent)
  })
  return {
    exited,
    stop() {
      if (isOver) return exited
      signalGroup(child, 'SIGTERM')
      const force = setTimeout(() => {
        signalGroup(child, 'SIGKILL')
        child.stdout?.destroy()
        child.stderr?.destroy()
      }, options.killAfterMs ?? KILL_AFTER_MS)
      return exited.finally(() => clearTimeout(force))
    },
  }
}
