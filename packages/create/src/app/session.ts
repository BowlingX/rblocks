import { messageOf } from '@rblocks/cli-kit'
import path from 'node:path'

import type { CreatedSite, Report } from '../report.ts'
import type { Send } from './bridge.ts'
import type { Launch, Running } from './process-group.ts'
import type { Command, FailureCode, NewSite } from './protocol.ts'

import { STEP_TITLES } from '../steps.ts'
import { type localSite, siteIsReady } from './site.ts'
import { watchSilence } from './watch.ts'

const STALLED_MS = 30_000
const GIVE_UP_MS = 15 * 60_000

const SITE_STEPS = {
  services: 'Starting the Docker services',
  site: 'Starting the site',
}

interface SessionOptions {
  send: Send
  launch: (options: Launch) => Running
  /** The command that creates a site, this CLI itself. */
  createCommand: (site: NewSite) => Pick<Launch, 'command' | 'args'>
  runChecks: () => Promise<void>
  localSite: typeof localSite
  isReady?: typeof siteIsReady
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

type Work = (task: Task) => Promise<void>

interface Task {
  step: string
  running: Running | undefined
  stopped: Stopped | undefined
}

/** Runs what the app asks for, one task at a time, and reports how it goes. */
export function appSession(options: SessionOptions) {
  const { send, launch, isReady = siteIsReady } = options
  let task: Task | undefined
  let server: (Running & { dir: string }) | undefined
  let created: CreatedSite | undefined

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

  async function stopServer() {
    const stopping = server
    if (!stopping) return
    server = undefined
    await stopping.stop()
    send({ type: 'site', state: 'stopped', dir: stopping.dir })
  }

  async function serve(current: Task, dir: string) {
    await stopServer()
    begin(current, 'site')
    const { url, command, args } = options.localSite(dir)
    let isOver = false
    const started = launch({
      command,
      args,
      cwd: dir,
      onOutput: (text) => send({ type: 'output', text }),
    })
    current.running = started
    const noticeEnd = async () => {
      await started.exited
      isOver = true
      if (server?.exited !== started.exited) return
      server = undefined
      send({ type: 'site', state: 'stopped', dir })
    }
    void noticeEnd()
    const isUp = await isReady(url, () => isOver)
    if (current.stopped) throw current.stopped
    if (!isUp) {
      const reason = isOver
        ? new Stopped('exited', 'The site stopped right after it started')
        : new Stopped('timeout', `The site did not answer at ${url}`)
      await started.stop()
      throw reason
    }
    server = { ...started, dir }
    end('site')
    const own = created?.dir === dir ? created : undefined
    send({
      type: 'site',
      state: 'running',
      dir,
      url,
      email: own?.email,
      nextSteps: own?.nextSteps ?? [],
    })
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
      cwd: path.dirname(site.dir),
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
      if (created?.dir !== site.dir) await create(current, site)
      await serve(current, site.dir)
    }

  const startServices =
    (dir: string): Work =>
    async (current) => {
      plan([{ id: 'services', title: SITE_STEPS.services }, siteStep])
      begin(current, 'services')
      const code = await runToEnd(current, {
        command: 'docker',
        args: ['compose', 'up', '-d'],
        cwd: dir,
      })
      if (code !== 0) {
        throw new Stopped('failed', 'Docker could not start the services')
      }
      end('services')
      await serve(current, dir)
    }

  async function run(work: Work) {
    if (task) return
    const current: Task = { step: '', running: undefined, stopped: undefined }
    task = current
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

  async function cancel() {
    if (task) await stop(task, new Stopped('cancelled', 'Cancelled'))
  }

  return {
    handle(command: Command): Promise<void> {
      switch (command.type) {
        case 'check':
          return options.runChecks()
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
