import { describe, expect, test } from 'vitest'

import type { Runner } from './run.ts'

import { ensureDockerCompose, pullImages } from './docker.ts'

function runner(statuses: Record<string, number>) {
  const calls: string[] = []
  const run: Runner = (_command, args) => {
    calls.push(args.join(' '))
    return {
      status: statuses[args.slice(0, 2).join(' ')] ?? 0,
      stdout: '',
      stderr: 'denied',
    }
  }
  return { calls, run }
}

describe('docker preflight', () => {
  test('ensureDockerCompose explains a missing compose plugin', () => {
    expect(() =>
      ensureDockerCompose(runner({ 'compose version': 1 }).run, '/app'),
    ).toThrow('Docker Compose is not available')
    expect(() => ensureDockerCompose(runner({}).run, '/app')).not.toThrow()
  })

  test('pullImages pulls only the infra services when the backend image exists locally', () => {
    const { calls, run } = runner({})
    pullImages(run, '/app', 'rblocks-backend:smoke')
    expect(calls).toEqual([
      'image inspect rblocks-backend:smoke',
      'compose pull pod postgres rustfs rustfs-init imgproxy mailcrab',
    ])
  })

  test('pullImages pulls everything and points at docker login when the backend image is denied', () => {
    const { calls, run } = runner({ 'image inspect': 1, 'compose pull': 1 })
    expect(() => pullImages(run, '/app', 'ghcr.io/x/y:1')).toThrow(
      'docker login ghcr.io',
    )
    expect(calls[1]).toBe('compose pull')
  })
})
