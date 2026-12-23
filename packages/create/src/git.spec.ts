import { expect, test } from 'vitest'

import type { Runner } from './run.ts'

import { initRepository } from './git.ts'

function runner(results: Record<string, { status?: number; stdout?: string }>) {
  const calls: string[] = []
  const run: Runner = (_command, args) => {
    const call = args.join(' ')
    calls.push(call)
    const result = results[args[0] ?? ''] ?? {}
    return {
      status: result.status ?? 0,
      stdout: result.stdout ?? '',
      stderr: 'Author identity unknown',
    }
  }
  return { calls, run }
}

const outsideRepository = { 'rev-parse': { status: 128 } }

test('initRepository commits the scaffold on main', () => {
  const lines: string[] = []
  const { calls, run } = runner(outsideRepository)
  expect(initRepository(run, '/app', (line) => lines.push(line))).toBe(
    'committed',
  )
  expect(calls).toEqual([
    'rev-parse --is-inside-work-tree',
    'init --initial-branch=main',
    'add -A -- . :!.rblocks-create.json',
    'commit --quiet -m Initial commit from create-rblocks',
  ])
  expect(lines).toEqual([])
})

test('initRepository keeps the repository when the commit fails', () => {
  const lines: string[] = []
  const { run } = runner({ ...outsideRepository, commit: { status: 128 } })
  expect(initRepository(run, '/app', (line) => lines.push(line))).toBe(
    'uncommitted',
  )
  expect(lines.join('\n')).toContain('Author identity unknown')
})

/** Answers the questions about a repository, HEAD last. */
function asked(cdup: string, head: number) {
  const calls: string[] = []
  const run: Runner = (_command, args) => {
    calls.push(args.join(' '))
    const answers: Record<string, string> = {
      '--is-inside-work-tree': 'true\n',
      '--show-cdup': cdup,
    }
    const status = args[1] === 'HEAD' ? head : 0
    return { status, stdout: answers[args[1] ?? ''] ?? '', stderr: '' }
  }
  return { calls, run }
}

test('initRepository finishes what an interrupted run began', () => {
  const started = asked('\n', 128)
  expect(initRepository(started.run, '/app', () => {})).toBe('committed')
  expect(started.calls.at(-1)).toContain('commit')
  const committed = asked('\n', 0)
  expect(initRepository(committed.run, '/app', () => {})).toBe('committed')
  expect(committed.calls.at(-1)).toBe('rev-parse HEAD')
})

test('initRepository leaves a directory inside a work tree alone', () => {
  const { calls, run } = asked('../\n', 0)
  expect(initRepository(run, '/app', () => {})).toBeUndefined()
  expect(calls.every((call) => call.startsWith('rev-parse'))).toBe(true)
})

test('initRepository skips a machine without git', () => {
  const run: Runner = () => {
    throw Object.assign(new Error('spawnSync git ENOENT'), { code: 'ENOENT' })
  }
  expect(initRepository(run, '/app', () => {})).toBeUndefined()
})

test('initRepository reports a failing init', () => {
  const { run } = runner({ ...outsideRepository, init: { status: 1 } })
  expect(() => initRepository(run, '/app', () => {})).toThrow('git init')
})
