import { describe, expect, test } from 'vitest'

import type { Report } from '../report.ts'
import type { Launch } from './process-group.ts'
import type { AppEvent } from './protocol.ts'

import { appSession } from './session.ts'

const dir = '/sites/my-site'
const site = {
  dir,
  adminEmail: 'me@example.com',
  adminPassword: 'hunter22',
  with: [],
  input: {},
}
const url = 'http://localhost:3001'

interface Started extends Launch {
  exit: (code: number) => void
  isStopped: boolean
}

/** Hands every started command to the test, which plays its part. */
function harness({
  ready = true,
  taken = false,
  stalledMs = 10_000,
  giveUpMs = 10_000,
  runChecks = () => Promise.resolve(),
} = {}) {
  let stopsAt = Promise.resolve()
  let exists = true
  const events: AppEvent[] = []
  const started: Started[] = []
  const session = appSession({
    send: (event) => events.push(event),
    launch(options) {
      const { promise, resolve } = Promise.withResolvers<number>()
      const command = { ...options, exit: resolve, isStopped: false }
      started.push(command)
      return {
        exited: promise,
        async stop() {
          command.isStopped = true
          await stopsAt
          resolve(143)
          return promise
        },
      }
    },
    createCommand: () => ({ command: 'create', args: [] }),
    runChecks,
    isTaken: () => Promise.resolve(taken),
    hasSite: () => exists,
    localSite: () => ({ url, command: 'pnpm', args: ['dev'] }),
    isReady: async (_url, isOver) => {
      await new Promise((resolve) => setTimeout(resolve, 5))
      return ready && !isOver()
    },
    stalledMs,
    giveUpMs,
  })
  const reports = (...all: Report[]) => {
    for (const each of all) started.at(-1)?.onReport?.(each)
  }
  const last = () => events.at(-1)
  /** Holds every stop back until the answered function runs. */
  const slowStops = () => {
    const { promise, resolve } = Promise.withResolvers<void>()
    stopsAt = promise
    return resolve
  }
  const deleteSite = () => {
    exists = false
  }
  return { events, started, session, reports, last, slowStops, deleteSite }
}

const createdSite = { dir, email: site.adminEmail, nextSteps: ['Push it'] }

async function createdHarness() {
  const all = harness()
  const creating = all.session.handle({ type: 'create', site })
  all.reports({ type: 'created', site: createdSite })
  all.started[0]?.exit(0)
  await creating
  return all
}

/** Ends the commands that start one after the other, each with its code. */
async function exitAll(started: Started[], codes: number[], index = 0) {
  const [code, ...rest] = codes
  if (code === undefined) return
  await expect.poll(() => started.length).toBeGreaterThan(index)
  started[index]?.exit(code)
  await exitAll(started, rest, index + 1)
}

describe('appSession', () => {
  test('creates a site, starts it and tells where it runs', async () => {
    const { events, started, session, reports, last } = harness()
    const creating = session.handle({ type: 'create', site })
    expect(started[0]?.env).toEqual({ RBLOCKS_ADMIN_PASSWORD: 'hunter22' })
    reports(
      { type: 'plan', steps: ['files'] },
      { type: 'step', id: 'files', state: 'running' },
    )
    started[0]?.onOutput('Creating my-site\n')
    reports(
      { type: 'step', id: 'files', state: 'done' },
      { type: 'created', site: createdSite },
    )
    started[0]?.exit(0)
    await creating
    expect(events).toEqual([
      {
        type: 'plan',
        steps: [
          { id: 'files', title: 'Creating the project files' },
          { id: 'site', title: 'Starting the site' },
        ],
      },
      { type: 'step', id: 'files', state: 'running' },
      { type: 'output', text: 'Creating my-site\n' },
      { type: 'step', id: 'files', state: 'done' },
      { type: 'step', id: 'site', state: 'running' },
      { type: 'step', id: 'site', state: 'done' },
      {
        type: 'site',
        state: 'running',
        dir,
        url,
        email: site.adminEmail,
        nextSteps: ['Push it'],
      },
    ])
    expect(JSON.stringify(events)).not.toContain('hunter22')
    await session.handle({ type: 'stop' })
    expect(started[1]?.isStopped).toBe(true)
    expect(last()).toEqual({ type: 'site', state: 'stopped', dir })
  })

  test('names the step that failed and what the setup said', async () => {
    const { started, session, reports, last } = harness()
    const creating = session.handle({ type: 'create', site })
    reports(
      { type: 'step', id: 'images', state: 'running' },
      { type: 'failed', message: 'docker compose pull failed' },
    )
    started[0]?.exit(1)
    await creating
    expect(last()).toEqual({
      type: 'failed',
      step: 'images',
      code: 'failed',
      message: 'docker compose pull failed',
    })
  })

  test('cancel stops the setup, and another create may follow', async () => {
    const { started, session, reports, last } = harness()
    const creating = session.handle({ type: 'create', site })
    reports({ type: 'step', id: 'install', state: 'running' })
    await session.handle({ type: 'cancel' })
    await creating
    expect(started[0]?.isStopped).toBe(true)
    expect(last()).toEqual({ type: 'cancelled', step: 'install' })
    void session.handle({ type: 'create', site })
    expect(started).toHaveLength(2)
    await session.close()
  })

  test('says when a step goes quiet and gives up in the end', async () => {
    const quiet = harness({ stalledMs: 5, giveUpMs: 30 })
    const creating = quiet.session.handle({ type: 'create', site })
    quiet.reports({ type: 'step', id: 'images', state: 'running' })
    await creating
    expect(quiet.events).toContainEqual({
      type: 'stalled',
      step: 'images',
      seconds: 0.005,
    })
    expect(quiet.last()).toMatchObject({ type: 'failed', code: 'timeout' })
  })

  test('does one thing at a time', async () => {
    const { started, session } = harness()
    const creating = session.handle({ type: 'create', site })
    await session.handle({ type: 'create', site })
    expect(started).toHaveLength(1)
    await session.close()
    await creating
  })

  test('work asked for right after a cancel waits for its end', async () => {
    const { events, started, session, slowStops } = harness()
    const creating = session.handle({ type: 'create', site })
    const release = slowStops()
    const cancelling = session.handle({ type: 'cancel' })
    const starting = session.handle({ type: 'start', dir })
    expect(started).toHaveLength(1)
    release()
    await Promise.all([creating, cancelling])
    await expect.poll(() => started.length).toBe(2)
    expect(events).toContainEqual({ type: 'cancelled', step: '' })
    started[1]?.exit(1)
    await starting
    expect(events.at(-1)).toMatchObject({ type: 'failed', step: 'services' })
  })

  test('a site that was created only starts again', async () => {
    const { started, session } = await createdHarness()
    await session.handle({ type: 'stop' })
    await session.handle({ type: 'create', site })
    expect(started.map(({ command }) => command)).toEqual([
      'create',
      'pnpm',
      'pnpm',
    ])
    await session.close()
  })

  test('starts the services before a site from an earlier run', async () => {
    const { started, session, last } = harness()
    const starting = session.handle({ type: 'start', dir })
    await exitAll(started, [0, 0, 0])
    await starting
    expect(started.map(({ args }) => args.join(' '))).toEqual([
      'compose up -d --wait postgres',
      'compose run --rm -T backend provision --skip-cors',
      'compose up -d',
      'dev',
    ])
    expect(last()).toMatchObject({ state: 'running', dir, nextSteps: [] })
    await session.close()
  })

  test('reports services and sites that do not come up', async () => {
    const services = harness()
    const starting = services.session.handle({ type: 'start', dir })
    await exitAll(services.started, [0, 1])
    await starting
    expect(services.last()).toMatchObject({ step: 'services', code: 'failed' })

    const silent = harness({ ready: false })
    const serving = silent.session.handle({ type: 'start', dir })
    await exitAll(silent.started, [0, 0, 0])
    await serving
    expect(silent.last()).toMatchObject({ step: 'site', code: 'timeout' })
    expect(silent.started[3]?.isStopped).toBe(true)

    const taken = harness({ taken: true })
    const blocked = taken.session.handle({ type: 'start', dir })
    await exitAll(taken.started, [0, 0, 0])
    await blocked
    expect(taken.last()).toMatchObject({ step: 'site', code: 'port' })
    expect(taken.started).toHaveLength(3)
  })

  test('waits for the site before to end, and leaves no server when cancelled meanwhile', async () => {
    const { started, session, last, slowStops } = await createdHarness()
    const letGo = slowStops()
    const again = session.handle({ type: 'create', site })
    const cancelling = session.handle({ type: 'cancel' })
    expect(started).toHaveLength(2)
    letGo()
    await Promise.all([again, cancelling])
    expect(started).toHaveLength(2)
    expect(last()).toMatchObject({ type: 'cancelled' })
  })

  test('starts again only once a stop is through', async () => {
    const { started, session, slowStops } = await createdHarness()
    const letGo = slowStops()
    const stopping = session.handle({ type: 'stop' })
    const again = session.handle({ type: 'create', site })
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(started).toHaveLength(2)
    letGo()
    await Promise.all([stopping, again])
    expect(started).toHaveLength(3)
    await session.close()
  })

  test('creates a site anew whose folder was deleted', async () => {
    const { started, session, deleteSite } = await createdHarness()
    await session.handle({ type: 'stop' })
    deleteSite()
    void session.handle({ type: 'create', site })
    expect(started.at(-1)?.command).toBe('create')
    await session.close()
  })

  test('shares one run of the checks', async () => {
    let runs = 0
    const { promise, resolve } = Promise.withResolvers<void>()
    const { session } = harness({
      runChecks() {
        runs += 1
        return promise
      },
    })
    const both = [1, 2].map(() => session.handle({ type: 'check' }))
    resolve()
    await Promise.all(both)
    expect(runs).toBe(1)
    await session.handle({ type: 'check' })
    expect(runs).toBe(2)
  })

  test('notices a site that ends by itself', async () => {
    const { started, last } = await createdHarness()
    started[1]?.exit(1)
    await expect.poll(last).toEqual({ type: 'site', state: 'stopped', dir })
  })
})
