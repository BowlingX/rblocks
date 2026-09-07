import { describe, expect, test } from 'vitest'

import type { Runner } from './run.ts'

import {
  ensureBackendImage,
  ensureDockerCompose,
  leftoverVolumes,
  pullImages,
  stopLeftoverStack,
} from './docker.ts'

function runner(statuses: Record<string, number>, stdout = '') {
  const calls: string[] = []
  const run: Runner = (_command, args) => {
    calls.push(args.join(' '))
    return {
      status: statuses[args.slice(0, 2).join(' ')] ?? 0,
      stdout,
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

  test('ensureBackendImage skips the pull when the image exists locally', () => {
    const { calls, run } = runner({})
    ensureBackendImage(run, '/app', 'rblocks-backend:smoke')
    expect(calls).toEqual(['image inspect rblocks-backend:smoke'])
  })

  test('ensureBackendImage pulls a missing image and points at docker login when denied', () => {
    const pulled = runner({ 'image inspect': 1 })
    ensureBackendImage(pulled.run, '/app', 'ghcr.io/x/y:1')
    expect(pulled.calls).toEqual([
      'image inspect ghcr.io/x/y:1',
      'pull ghcr.io/x/y:1',
    ])
    const denied = runner({ 'image inspect': 1, 'pull ghcr.io/x/y:1': 1 })
    expect(() =>
      ensureBackendImage(denied.run, '/app', 'ghcr.io/x/y:1'),
    ).toThrow('docker login ghcr.io')
  })

  test('pullImages pulls the infra services', () => {
    const { calls, run } = runner({})
    pullImages(run, '/app')
    expect(calls).toEqual([
      'compose pull pod postgres rustfs rustfs-init imgproxy mailcrab',
    ])
    expect(() => pullImages(runner({ 'compose pull': 1 }).run, '/app')).toThrow(
      'docker compose pull failed',
    )
  })

  test('stopLeftoverStack takes down the containers of an earlier stack with the same name', () => {
    const running = runner({}, 'abc123\n')
    expect(stopLeftoverStack(running.run, '/app', 'my-site')).toBe(true)
    expect(running.calls).toEqual([
      'ps -aq --filter label=com.docker.compose.project=my-site',
      'compose -p my-site down',
    ])
    const idle = runner({})
    expect(stopLeftoverStack(idle.run, '/app', 'my-site')).toBe(false)
    expect(idle.calls).toHaveLength(1)
  })

  test('leftoverVolumes lists the volumes of an earlier stack with the same name', () => {
    const { calls, run } = runner(
      {},
      'my-site_postgres-data\nmy-site_rustfs-data\n',
    )
    expect(leftoverVolumes(run, '/app', 'my-site')).toEqual([
      'my-site_postgres-data',
      'my-site_rustfs-data',
    ])
    expect(calls).toEqual([
      'volume ls -q --filter label=com.docker.compose.project=my-site',
    ])
    expect(leftoverVolumes(runner({}).run, '/app', 'my-site')).toEqual([])
  })
})
