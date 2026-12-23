import path from 'node:path'
import * as z from 'zod'

import type { Admin } from './args.ts'
import type { Runner, RunOptions } from './run.ts'
import type { Once } from './setup.ts'
import type { StackPorts } from './stack.ts'

import { upsertEnv } from './env-file.ts'
import { runChecked } from './run.ts'
import { INFRA_SERVICES, localUrl } from './stack.ts'

const OAUTH_SCOPES =
  'content:read_published,content:read,publish:read,schema:sync'
const HEALTH_TIMEOUT_MS = 120_000
const HEALTH_INTERVAL_MS = 2_000
export const BACKEND_RUN = ['run', '--rm', '-T', 'backend']
const ROLE_SYNC = [
  'exec',
  '-T',
  'postgres',
  'sh',
  '/docker-entrypoint-initdb.d/01-rblocks.sh',
]

const OAuthClient = z.object({
  clientId: z.string().min(1),
  clientSecret: z.string().min(1),
})

type OAuthClient = z.infer<typeof OAuthClient>

const Health = z.object({ version: z.string().default('unknown') })

export interface Clock {
  fetchFn: typeof fetch
  sleep: (ms: number) => Promise<void>
  now: () => number
}

interface BootstrapOptions extends Partial<Clock> {
  dir: string
  appName: string
  admin: Admin
  oauthClientId: string
  ports: StackPorts
  run: Runner
  log: (line: string) => void
  once: Once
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

function createOAuthClient(
  options: BootstrapOptions,
  args: string[],
): OAuthClient {
  const result = runChecked(
    options.run,
    'docker',
    [
      'compose',
      ...BACKEND_RUN,
      'create-oauth-client',
      ...args,
      '--replace',
      '--json',
    ],
    { cwd: options.dir, capture: true },
  )
  return parseClientJson(result.stdout)
}

async function healthVersion(fetchFn: typeof fetch, url: string) {
  const response = await fetchFn(url).catch(() => null)
  if (!response?.ok) return null
  return Health.parse(await response.json()).version
}

async function waitForBackend(
  clock: Clock,
  url: string,
  deadline: number,
): Promise<string> {
  const version = await healthVersion(clock.fetchFn, url)
  if (version !== null) return version
  if (clock.now() >= deadline) {
    throw new Error(
      `The backend did not become healthy at ${url} within ${HEALTH_TIMEOUT_MS / 1000}s; check "docker compose logs backend".`,
    )
  }
  await clock.sleep(HEALTH_INTERVAL_MS)
  return waitForBackend(clock, url, deadline)
}

function provisionClients(options: BootstrapOptions) {
  options.log(`Creating OAuth client ${options.oauthClientId}`)
  const client = createOAuthClient(options, [
    '--client-id',
    options.oauthClientId,
    '--name',
    `${options.appName} web`,
    '--scopes',
    OAUTH_SCOPES,
  ])
  const mcpClientId = `${options.appName}-mcp`
  options.log(`Creating MCP resource server client ${mcpClientId}`)
  const mcp = createOAuthClient(options, [
    '--kind',
    'resource-server',
    '--client-id',
    mcpClientId,
    '--name',
    `${options.appName} MCP`,
  ])
  upsertEnv(path.join(options.dir, '.env'), {
    BLOCKS_OAUTH_CLIENT_ID: client.clientId,
    BLOCKS_OAUTH_CLIENT_SECRET: client.clientSecret,
    BLOCKS_MCP_CLIENT_ID: mcp.clientId,
    BLOCKS_MCP_CLIENT_SECRET: mcp.clientSecret,
  })
}

function setUpDatabase(options: BootstrapOptions) {
  options.log('Starting PostgreSQL')
  compose(options, ['up', '-d', '--wait', 'postgres'])
  options.log('Syncing database roles with .env')
  compose(options, ROLE_SYNC)
  options.log('Starting RustFS, imgproxy and Mailcrab')
  compose(options, ['up', '-d', ...INFRA_SERVICES])
  options.log('Applying database migrations and registering the native app')
  compose(options, [...BACKEND_RUN, 'provision', '--skip-cors'])
  options.log('Resetting JWT signing keys')
  compose(options, [...BACKEND_RUN, 'reset-jwks'])
}

function createAdmin(options: BootstrapOptions) {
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
    { input: options.admin.password ?? '' },
  )
}

function startBackend(options: BootstrapOptions) {
  const clock: Clock = {
    fetchFn: options.fetchFn ?? fetch,
    sleep: options.sleep ?? defaultSleep,
    now: options.now ?? Date.now,
  }
  options.log('Starting the backend')
  compose(options, ['up', '-d', 'backend'])
  return waitForBackend(
    clock,
    `${localUrl(options.ports.backend)}/healthz`,
    clock.now() + HEALTH_TIMEOUT_MS,
  )
}

/** Sets up the stack and answers the running backend's version. */
export async function bootstrap(options: BootstrapOptions) {
  let version = 'unknown'
  await options.once('database', () => setUpDatabase(options))
  await options.once('account', () => createAdmin(options))
  await options.once('clients', () => provisionClients(options))
  await options.once('backend', async () => {
    version = await startBackend(options)
  })
  return version
}
