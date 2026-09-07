import { EXIT_CODES } from '@rblocks/cli-kit'
import path from 'node:path'
import { z } from 'zod'

import type { Admin } from './args.ts'
import type { Runner, RunOptions } from './run.ts'

import { upsertEnv } from './env-file.ts'
import { runChecked } from './run.ts'
import { BACKEND_URL, INFRA_SERVICES } from './stack.ts'

const OAUTH_SCOPES = 'content:read_published,publish:read'
const HEALTHZ_URL = `${BACKEND_URL}/healthz`
const HEALTH_TIMEOUT_MS = 120_000
const HEALTH_INTERVAL_MS = 2_000
const BACKEND_RUN = ['run', '--rm', '-T', 'backend']

const OAuthClient = z.object({
  clientId: z.string().min(1),
  clientSecret: z.string().min(1),
})

type OAuthClient = z.infer<typeof OAuthClient>

const Health = z.object({ version: z.string().default('unknown') })

interface Clock {
  fetchFn: typeof fetch
  sleep: (ms: number) => Promise<void>
  now: () => number
}

export interface BootstrapOptions extends Partial<Clock> {
  dir: string
  appName: string
  admin: Admin
  oauthClientId: string
  run: Runner
  log: (line: string) => void
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

function compose(
  options: BootstrapOptions,
  args: string[],
  extra: Partial<RunOptions> = {},
) {
  return runChecked(options.run, 'docker', ['compose', ...args], {
    cwd: options.dir,
    ...extra,
  })
}

function jsonOrNull(line: string): unknown {
  try {
    return JSON.parse(line)
  } catch {
    return null
  }
}

export function parseClientJson(stdout: string): OAuthClient {
  const line = stdout
    .trim()
    .split('\n')
    .findLast((candidate) => candidate !== '')
  const parsed = OAuthClient.safeParse(jsonOrNull(line ?? ''))
  if (!parsed.success) {
    throw new Error('create-oauth-client did not print a client id and secret')
  }
  return parsed.data
}

function createOAuthClient(options: BootstrapOptions): OAuthClient {
  const result = options.run(
    'docker',
    [
      'compose',
      ...BACKEND_RUN,
      'create-oauth-client',
      '--client-id',
      options.oauthClientId,
      '--name',
      `${options.appName} web`,
      '--scopes',
      OAUTH_SCOPES,
      '--json',
    ],
    { cwd: options.dir, capture: true },
  )
  if (result.status === 0) return parseClientJson(result.stdout)
  if (result.status === EXIT_CODES.conflict) {
    throw new Error(
      `OAuth client "${options.oauthClientId}" already exists: an earlier stack with the same project name left its database volume behind. Run "docker compose down -v" in ${options.dir} for a clean slate, or rerun with --oauth-client-id <another id>.`,
    )
  }
  throw new Error(`create-oauth-client failed:\n${result.stderr.trim()}`)
}

async function healthVersion(fetchFn: typeof fetch) {
  const response = await fetchFn(HEALTHZ_URL).catch(() => null)
  if (!response?.ok) return null
  return Health.parse(await response.json()).version
}

async function waitForBackend(clock: Clock, deadline: number): Promise<string> {
  const version = await healthVersion(clock.fetchFn)
  if (version !== null) return version
  if (clock.now() >= deadline) {
    throw new Error(
      `The backend did not become healthy at ${HEALTHZ_URL} within ${HEALTH_TIMEOUT_MS / 1000}s; check "docker compose logs backend".`,
    )
  }
  await clock.sleep(HEALTH_INTERVAL_MS)
  return waitForBackend(clock, deadline)
}

export async function bootstrap(options: BootstrapOptions) {
  const clock: Clock = {
    fetchFn: options.fetchFn ?? fetch,
    sleep: options.sleep ?? defaultSleep,
    now: options.now ?? Date.now,
  }
  options.log('Starting PostgreSQL, RustFS, imgproxy and Mailcrab')
  compose(options, ['up', '-d', ...INFRA_SERVICES])
  options.log('Applying database migrations')
  compose(options, [...BACKEND_RUN, 'migrate', '--current'])
  options.log(`Creating admin user ${options.admin.email}`)
  compose(
    options,
    [
      ...BACKEND_RUN,
      'create-user',
      '--email',
      options.admin.email,
      '--role',
      'admin',
      '--password-stdin',
      '--exists-ok',
    ],
    { input: options.admin.password },
  )
  options.log(`Creating OAuth client ${options.oauthClientId}`)
  const client = createOAuthClient(options)
  upsertEnv(path.join(options.dir, '.env'), {
    BLOCKS_OAUTH_CLIENT_ID: client.clientId,
    BLOCKS_OAUTH_CLIENT_SECRET: client.clientSecret,
  })
  options.log('Starting the backend')
  compose(options, ['up', '-d', 'backend'])
  const version = await waitForBackend(clock, clock.now() + HEALTH_TIMEOUT_MS)
  return { client, version }
}
