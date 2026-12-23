import { expect, test } from 'vitest'

import type { Runner } from './run.ts'

import {
  ensureBackendImage,
  ensureDockerCompose,
  leftoverVolumes,
  pullImages,
  stopLeftoverStack,
} from './docker.ts'

const log = () => {}
const pause = () => {}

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

test('ensureDockerCompose explains a missing compose plugin', () => {
  expect(() =>
    ensureDockerCompose(runner({ 'compose version': 1 }).run, '/app'),
  ).toThrow('Docker Compose is not available')
  expect(() => ensureDockerCompose(runner({}).run, '/app')).not.toThrow()
})

test('ensureBackendImage skips the pull when the image exists locally', () => {
  const { calls, run } = runner({})
  ensureBackendImage(run, '/app', 'rblocks-backend:smoke', log, pause)
  expect(calls).toEqual(['image inspect rblocks-backend:smoke'])
})

test('ensureBackendImage pulls a missing image and points at docker login when denied', () => {
  const pulled = runner({ 'image inspect': 1 })
  ensureBackendImage(pulled.run, '/app', 'ghcr.io/x/y:1', log, pause)
  expect(pulled.calls).toEqual([
    'image inspect ghcr.io/x/y:1',
    'pull ghcr.io/x/y:1',
  ])
  const denied = runner({ 'image inspect': 1, 'pull ghcr.io/x/y:1': 1 })
  expect(() =>
    ensureBackendImage(denied.run, '/app', 'ghcr.io/x/y:1', log, pause),
  ).toThrow('docker login ghcr.io')
  expect(denied.calls).toHaveLength(2)
})

test('a failed download is tried again', () => {
  const statuses = [1, 1, 0]
  const pauses: number[] = []
  const run: Runner = () => ({
    status: statuses.shift() ?? 0,
    stdout: '',
    stderr: '',
  })
  pullImages(run, '/app', log, (ms) => void pauses.push(ms))
  expect(statuses).toEqual([])
  expect(pauses).toEqual([2000, 5000])
})

test('pullImages pulls the infra services', () => {
  const { calls, run } = runner({})
  pullImages(run, '/app', log, pause)
  expect(calls).toEqual([
    'compose pull pod postgres rustfs rustfs-init imgproxy mailcrab jaeger',
  ])
  expect(() =>
    pullImages(runner({ 'compose pull': 1 }).run, '/app', log, pause),
  ).toThrow('docker compose pull failed')
})

function listing(byFilter: Record<string, string>) {
  const calls: string[] = []
  const run: Runner = (_command, args) => {
    const call = args.join(' ')
    calls.push(call)
    const stdout =
      Object.entries(byFilter).find(([suffix]) => call.endsWith(suffix))?.[1] ??
      ''
    return { status: 0, stdout, stderr: '' }
  }
  return { calls, run }
}

const target = { project: 'my-site', dir: '/work/my-site' }
const ownFilter = 'label=dev.rblocks.target=/work/my-site'

test('stopLeftoverStack takes down an earlier stack created for the same directory', () => {
  const running = listing({
    'project=my-site': 'abc123\n',
    [ownFilter]: 'abc123\n',
  })
  expect(stopLeftoverStack(running.run, '/app', target)).toBe(true)
  expect(running.calls.at(-1)).toBe('compose -p my-site down --remove-orphans')
  const idle = listing({})
  expect(stopLeftoverStack(idle.run, '/app', target)).toBe(false)
  expect(idle.calls).toHaveLength(1)
})

test('a same-named stack of another directory is neither stopped nor reused', () => {
  const foreign = listing({ 'project=my-site': 'abc123\n' })
  expect(() => stopLeftoverStack(foreign.run, '/app', target)).toThrow(
    'was not created for /work/my-site',
  )
  expect(foreign.calls.some((call) => call.startsWith('compose'))).toBe(false)
  expect(() => leftoverVolumes(foreign.run, '/app', target)).toThrow(
    'Choose another app name',
  )
})

test('leftoverVolumes lists the volumes of an earlier stack for the same directory', () => {
  const volumes = 'my-site_postgres-data\nmy-site_rustfs-data\n'
  const { run } = listing({ 'project=my-site': volumes, [ownFilter]: volumes })
  expect(leftoverVolumes(run, '/app', target)).toEqual([
    'my-site_postgres-data',
    'my-site_rustfs-data',
  ])
  expect(leftoverVolumes(listing({}).run, '/app', target)).toEqual([])
})
