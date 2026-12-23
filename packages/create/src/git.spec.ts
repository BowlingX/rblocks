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

test('initRepository leaves a directory inside a work tree alone', () => {
  const { calls, run } = runner({ 'rev-parse': { stdout: 'true\n' } })
  expect(initRepository(run, '/app', () => {})).toBeUndefined()
  expect(calls).toEqual(['rev-parse --is-inside-work-tree'])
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
