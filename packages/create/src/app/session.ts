import { messageOf } from '@rblocks/cli-kit'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'

import type { CreatedSite, Report } from '../report.ts'
import type { Send } from './bridge.ts'
import type { Launch, Running } from './process-group.ts'
import type { Command, FailureCode, NewSite } from './protocol.ts'

import { BACKEND_RUN } from '../bootstrap.ts'
import { isPortTaken } from '../ports.ts'
import { STEP_TITLES } from '../steps.ts'
import { type localSite, siteIsReady } from './site.ts'
import { watchSilence } from './watch.ts'

const STALLED_MS = 30_000
const GIVE_UP_MS = 15 * 60_000

const SITE_STEPS = {
  services: 'Starting the Docker services',
  site: 'Starting the site',
}

/** Migrates and registers the native app, which a site of an earlier version may lack. */
const START_SERVICES = [
  ['up', '-d', '--wait', 'postgres'],
  [...BACKEND_RUN, 'provision', '--skip-cors'],
  ['up', '-d'],
]

interface SessionOptions {
  send: Send
  launch: (options: Launch) => Running
  /** The command that creates a site, this CLI itself. */
  createCommand: (site: NewSite) => Pick<Launch, 'command' | 'args'>
  runChecks: () => Promise<void>
  localSite: typeof localSite
  isReady?: typeof siteIsReady
  isTaken?: typeof isPortTaken
  hasSite?: (dir: string) => boolean
  stalledMs?: number
  giveUpMs?: number
}

class Stopped extends Error {
  readonly code: FailureCode | 'cancelled'

  constructor(code: FailureCode | 'cancelled', message: string) {
    super(message)
    this.code = code
  }
}

const siteExists = (dir: string) => existsSync(path.join(dir, 'package.json'))

type Work = (task: Task) => Promise<void>

interface Task {
  step: string
  running: Running | undefined
  stopped: Stopped | undefined
}

/** Runs what the app asks for, one task at a time, and reports how it goes. */
export function appSession(options: SessionOptions) {
  const { send, launch, isReady = siteIsReady } = options
  const { isTaken = isPortTaken, hasSite = siteExists } = options
  let task: Task | undefined
  let working = Promise.resolve()
  let server: (Running & { dir: string }) | undefined
  let created: CreatedSite | undefined
  let checking: Promise<void> | undefined
  let stopping = Promise.resolve()

  function begin(current: Task, step: string) {
    current.step = step
    send({ type: 'step', id: step, state: 'running' })
  }

  const end = (step: string) => send({ type: 'step', id: step, state: 'done' })

  function stop(current: Task, reason: Stopped) {
    current.stopped ??= reason
    return current.running?.stop()
  }

  /** Runs a command to its end, and stops it when it has been silent for too long. */
  async function runToEnd(current: Task, command: Omit<Launch, 'onOutput'>) {
    const silence = watchSilence({
      stalledMs: options.stalledMs ?? STALLED_MS,
      giveUpMs: options.giveUpMs ?? GIVE_UP_MS,
      onStalled: (seconds) =>
        send({ type: 'stalled', step: current.step, seconds }),
      onGiveUp: () =>
        void stop(current, new Stopped('timeout', 'Nothing happened for long')),
    })
    current.running = launch({
      ...command,
      onOutput(text) {
        silence.heard()
        send({ type: 'output', text })
      },
    })
    const code = await current.running.exited
    silence.stop()
    if (current.stopped) throw current.stopped
    return code
  }

  async function endServer(ending: Running & { dir: string }) {
    await ending.stop()
    send({ type: 'site', state: 'stopped', dir: ending.dir })
  }

  /** Ends with the server's end, also for a stop that is under way. */
  function stopServer() {
    if (server) stopping = endServer(server)
    server = undefined
    return stopping
  }

  async function assertFree(url: string) {
    const port = Number(new URL(url).port)
    if (!port || !(await isTaken(port))) return
    throw new Stopped('port', `Another program uses port ${port}`)
  }

  /** The dev server, whose end is told unless something stopped it. */
  function startServer(dir: string, command: Pick<Launch, 'command' | 'args'>) {
    let isOver = false
    const started = launch({
      ...command,
      cwd: dir,
      onOutput: (text) => send({ type: 'output', text }),
    })
    const noticeEnd = async () => {
      await started.exited
      isOver = true
      if (server?.exited !== started.exited) return
      server = undefined
      send({ type: 'site', state: 'stopped', dir })
    }
    void noticeEnd()
    return { started, isOver: () => isOver }
  }

  function tellRunning(dir: string, url: string) {
    const own = created?.dir === dir ? created : undefined
    const { email, nextSteps = [] } = own ?? {}
    send({ type: 'site', state: 'running', dir, url, email, nextSteps })
  }

  async function serve(current: Task, dir: string) {
    await stopServer()
    begin(current, 'site')
    const { url, ...command } = options.localSite(dir)
    await assertFree(url)
    if (current.stopped) throw current.stopped
    const { started, isOver } = startServer(dir, command)
    current.running = started
    const isUp = await isReady(url, isOver)
    if (!isUp || current.stopped) {
      const reason = isOver()
        ? new Stopped('exited', 'The site stopped right after it started')
        : new Stopped('timeout', `The site did not answer at ${url}`)
      await started.stop()
      throw current.stopped ?? reason
    }
    server = { ...started, dir }
    end('site')
    tellRunning(dir, url)
  }

  const plan = (steps: { id: string; title: string }[]) =>
    send({ type: 'plan', steps })

  const siteStep = { id: 'site', title: SITE_STEPS.site }

  async function create(current: Task, site: NewSite) {
    let failure: string | undefined
    const onReport = (report: Report) => {
      if (report.type === 'plan') {
        const steps = report.steps.map((id) => ({ id, title: STEP_TITLES[id] }))
        plan([...steps, siteStep])
      } else if (report.type === 'step') {
        if (report.state === 'running') begin(current, report.id)
        else end(report.id)
      } else if (report.type === 'created') {
        created = report.site
      } else {
        failure = report.message
      }
    }
    const code = await runToEnd(current, {
      ...options.createCommand(site),
      cwd: homedir(),
      env: { RBLOCKS_ADMIN_PASSWORD: site.adminPassword },
      onReport,
    })
    if (code !== 0) {
      throw new Stopped('failed', failure ?? 'The setup ended unexpectedly')
    }
  }

  const createAndServe =
    (site: NewSite): Work =>
    async (current) => {
      const isCreated = created?.dir === site.dir && hasSite(site.dir)
      if (!isCreated) await create(current, site)
      await serve(current, site.dir)
    }

  const startDocker = (current: Task, dir: string) =>
    START_SERVICES.reduce(async (previous, args) => {
      await previous
      const code = await runToEnd(current, {
        command: 'docker',
        args: ['compose', ...args],
        cwd: dir,
      })
      if (code === 0) return
      throw new Stopped('failed', 'Docker could not start the services')
    }, Promise.resolve())

  const startServices =
    (dir: string): Work =>
    async (current) => {
      plan([{ id: 'services', title: SITE_STEPS.services }, siteStep])
      begin(current, 'services')
      await startDocker(current, dir)
      end('services')
      await serve(current, dir)
    }

  /** Work asked for while a stopped task still ends waits for it. */
  async function run(work: Work) {
    if (task?.stopped) await working
    if (task) return
    task = { step: '', running: undefined, stopped: undefined }
    working = perform(work, task)
    await working
  }

  async function perform(work: Work, current: Task) {
    try {
      await work(current)
    } catch (error) {
      const { step } = current
      const code = error instanceof Stopped ? error.code : 'failed'
      send(
        code === 'cancelled'
          ? { type: 'cancelled', step }
          : { type: 'failed', step, code, message: messageOf(error) },
      )
    } finally {
      task = undefined
    }
  }

  /** Shares one run, so an older one's late answers never follow a newer one's. */
  function check() {
    checking ??= options.runChecks().finally(() => {
      checking = undefined
    })
    return checking
  }

  async function cancel() {
    if (task) await stop(task, new Stopped('cancelled', 'Cancelled'))
  }

  return {
    handle(command: Command): Promise<void> {
      switch (command.type) {
        case 'check':
          return check()
        case 'create':
          return run(createAndServe(command.site))
        case 'start':
          return run(startServices(command.dir))
        case 'stop':
          return stopServer()
        case 'cancel':
          return cancel()
      }
    },
    async close() {
      await cancel()
      await stopServer()
    },
  }
}
