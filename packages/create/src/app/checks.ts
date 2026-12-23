import { execFile } from 'node:child_process'
import { statfs } from 'node:fs/promises'
import { homedir } from 'node:os'

import { resolvePackageManager } from '../package-manager.ts'
import { backendImageFor, readVersions } from '../versions.ts'

const TIMEOUT_MS = 20_000
const GIB = 1024 ** 3
const NEEDED_GIB = 10
const OLDEST_NODE = 22

const TITLES = {
  node: 'Node.js',
  packageManager: 'Package manager',
  git: 'Git',
  docker: 'Docker',
  packages: 'rblocks packages',
  image: 'rblocks backend',
  disk: 'Disk space',
}

type CheckId = keyof typeof TITLES

type Problem =
  | 'outdated'
  | 'missing'
  | 'stopped'
  | 'denied'
  | 'timeout'
  | 'failed'
  | 'low'

interface Finding {
  state: 'ok' | 'warning' | 'missing'
  detail: string
  problem?: Problem
  help?: string
}

export type CheckResult = { id: string; title: string } & (
  | Finding
  | { state: 'checking' }
)

interface Answer {
  out?: string
  problem?: 'missing' | 'timeout' | 'failed'
  /** What the command said when it failed. */
  said?: string
}

export type Ask = (command: string, args: string[]) => Promise<Answer>

const askCommand: Ask = (command, args) =>
  new Promise((resolve) => {
    execFile(
      command,
      args,
      { timeout: TIMEOUT_MS },
      (error, stdout, stderr) => {
        if (!error) resolve({ out: stdout.trim() })
        else if (error.code === 'ENOENT') resolve({ problem: 'missing' })
        else if (error.killed) resolve({ problem: 'timeout' })
        else resolve({ problem: 'failed', said: `${stdout}\n${stderr}`.trim() })
      },
    )
  })

export interface Machine {
  ask: Ask
  nodeVersion: string
  packageManager: { name: string; version: string | undefined }
  freeBytes: () => Promise<number>
}

/** The package manager new sites get: pnpm when installed, else npm. */
export const preferredPackageManager = () =>
  resolvePackageManager(undefined, '')

const thisMachine = (): Machine => ({
  ask: askCommand,
  nodeVersion: process.versions.node,
  packageManager: preferredPackageManager(),
  freeBytes: async () => {
    const { bavail, bsize } = await statfs(homedir())
    return bavail * bsize
  },
})

const ok = (detail: string): Finding => ({ state: 'ok', detail })

const missing = (problem: Problem, detail: string, help?: string): Finding => ({
  state: 'missing',
  problem,
  detail,
  ...(help && { help }),
})

function node({ nodeVersion }: Machine) {
  return Number(nodeVersion.split('.')[0]) >= OLDEST_NODE
    ? ok(nodeVersion)
    : missing(
        'outdated',
        `Version ${nodeVersion}; ${OLDEST_NODE} or newer is needed`,
        'https://nodejs.org/en/download',
      )
}

const packageManager = ({ packageManager: { name, version } }: Machine) =>
  version
    ? ok(`${name} ${version}`)
    : missing(
        'missing',
        'Neither pnpm nor npm was found',
        'https://pnpm.io/installation',
      )

async function git({ ask }: Machine): Promise<Finding> {
  const { out } = await ask('git', ['--version'])
  if (out) return ok(out.replace('git version ', ''))
  return {
    state: 'warning',
    problem: 'missing',
    detail: 'Not found; the site gets no git repository',
    help: 'https://git-scm.com/downloads',
  }
}

async function docker({ ask }: Machine) {
  const { out, problem } = await ask('docker', [
    'version',
    '--format',
    '{{.Server.Version}}',
  ])
  if (out) return ok(out)
  if (problem !== 'missing') {
    return missing('stopped', 'Installed, but not running; start it')
  }
  return missing(
    'missing',
    'Install Docker Desktop or OrbStack',
    'https://www.docker.com/products/docker-desktop/',
  )
}

const OFFLINE =
  /ENOTFOUND|EAI_AGAIN|ECONN|ETIMEDOUT|no such host|dial tcp|unreachable/iu
const DENIED = /\b40[134]\b|denied|unauthorized|forbidden|not found|ENEEDAUTH/iu

/** Tells missing access from a network or a tool that doesn't work. */
function refused(
  { problem, said = '' }: Answer,
  { host, tool, denied }: { host: string; tool: string; denied: string },
) {
  if (problem === 'missing') return missing('missing', `Needs ${tool}`)
  if (problem === 'timeout' || OFFLINE.test(said)) {
    return missing('timeout', `${host} did not answer; check your network`)
  }
  if (DENIED.test(said)) return missing('denied', denied)
  return missing('failed', said.split('\n').at(-1) || `${tool} failed`)
}

async function packages({ ask, packageManager: { name } }: Machine) {
  const answer = await ask(name, ['view', '@rblocks/core', 'version'])
  if (answer.out) return ok(answer.out)
  return refused(answer, {
    host: 'The npm registry',
    tool: name,
    denied: `No access to the @rblocks packages; run "${name} login" in Terminal`,
  })
}

async function image({ ask }: Machine) {
  const name = backendImageFor(readVersions())
  const found = ok(name.split(':').at(-1) ?? name)
  const local = await ask('docker', ['image', 'inspect', name])
  if (local.out) return found
  const answer = await ask('docker', ['manifest', 'inspect', name])
  if (answer.out) return found
  return refused(answer, {
    host: 'ghcr.io',
    tool: 'Docker',
    denied:
      'No access to the backend image; run "docker login ghcr.io" in Terminal',
  })
}

async function disk({ freeBytes }: Machine) {
  const free = Math.floor((await freeBytes()) / GIB)
  return free >= NEEDED_GIB
    ? ok(`${free} GB free`)
    : missing('low', `${free} GB free; about ${NEEDED_GIB} GB are needed`)
}

const CHECKS: Record<
  CheckId,
  (machine: Machine) => Finding | Promise<Finding>
> = { node, packageManager, git, docker, packages, image, disk }

/** Checks everything a site needs side by side, and reports each answer as it comes. */
export async function runChecks(
  report: (item: CheckResult) => void,
  machine = thisMachine(),
) {
  const ids = Object.keys(CHECKS) as CheckId[]
  for (const id of ids) report({ id, title: TITLES[id], state: 'checking' })
  await Promise.all(
    ids.map(async (id) =>
      report({ id, title: TITLES[id], ...(await CHECKS[id](machine)) }),
    ),
  )
}
