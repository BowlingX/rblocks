import { type ChildProcess, spawn } from 'node:child_process'
import { createWriteStream, readFileSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { request } from 'node:https'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { setTimeout as sleep } from 'node:timers/promises'
import { parseEnv } from 'node:util'
import { type Browser, chromium } from 'playwright'

const ROOT = resolve(import.meta.dirname, '..')
const REPORTS = join(ROOT, 'reports/mcp-conformance')
const MCPJAM_CLI = '@mcpjam/cli@5.11.3'
const PROTOCOL = '2026-07-28'
const REDIRECT = 'http://localhost:6275/callback'
const CIMD_REDIRECT = 'http://localhost:6274/callback'
const CONSENT_URL = /^OAUTH_CONSENT_URL: (\S+)$/u
const STACK_TIMEOUT_MS = 180_000
const RBLOCKS_CLI =
  process.env['RBLOCKS_CLI'] ??
  'pnpm --silent --filter @rblocks/backend cli-https'

function readEnv(path: string) {
  return parseEnv(readFileSync(join(ROOT, path), 'utf8'))
}

const BACKEND_HTTPS = readEnv('packages/backend/.env.https')
const [MCP_URL = ''] = JSON.parse(
  BACKEND_HTTPS['MCP_RESOURCES'] ?? '[]',
) as string[]
const APP_ORIGIN = new URL(MCP_URL).origin
const AUTH_ORIGIN = BACKEND_HTTPS['AUTH_AUDIENCE'] ?? ''
const FIXTURES = readEnv('packages/backend/.migrate.env')

let stack: ChildProcess[] = []

function required(name: string, value: string | undefined) {
  if (!value) throw new Error(`Set ${name}.`)
  return value
}

function login() {
  return {
    email: required(
      'MCP_LOGIN_EMAIL',
      process.env['MCP_LOGIN_EMAIL'] ?? FIXTURES['FIXTURES_USERNAME'],
    ),
    password: required(
      'MCP_LOGIN_PASSWORD',
      process.env['MCP_LOGIN_PASSWORD'] ?? FIXTURES['FIXTURES_PASSWORD'],
    ),
  }
}

type Login = ReturnType<typeof login>

function statusOf(url: string, method = 'GET') {
  return new Promise<number>((settle) => {
    const probe = request(url, { method }, (response) => {
      response.resume()
      settle(response.statusCode ?? 0)
    })
    probe.on('error', () => settle(0))
    probe.end()
  })
}

async function stackReady() {
  const statuses = await Promise.all([
    statusOf(`${AUTH_ORIGIN}/healthz`),
    statusOf(`${APP_ORIGIN}/healthz`),
    statusOf(MCP_URL, 'POST'),
  ])
  return statuses.join() === '200,200,401'
}

async function appReady() {
  return (await statusOf(`${APP_ORIGIN}/healthz`)) === 200
}

async function waitUntil(
  ready: () => Promise<boolean>,
  deadline = Date.now() + STACK_TIMEOUT_MS,
) {
  if (await ready()) return
  if (Date.now() > deadline) {
    throw new Error(
      `The stack at ${MCP_URL} did not come up; see the logs in ${REPORTS}.`,
    )
  }
  await sleep(2000)
  await waitUntil(ready, deadline)
}

function startDevServer(name: string) {
  const log = createWriteStream(join(REPORTS, `${name}.log`))
  const child = spawn('pnpm', ['--filter', `@rblocks/${name}`, 'dev-https'], {
    cwd: ROOT,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  child.stdout.pipe(log)
  child.stderr.pipe(log)
  stack.push(child)
}

async function startStack() {
  startDevServer('next-integration')
  await waitUntil(appReady)
  startDevServer('backend')
  await waitUntil(stackReady)
}

function stopStack() {
  for (const child of stack) {
    if (child.pid !== undefined && child.exitCode === null) {
      process.kill(-child.pid, 'SIGTERM')
    }
  }
  stack = []
}

function exitOf(child: ChildProcess) {
  return new Promise<number>((settle) => {
    child.on('close', (code) => settle(code ?? 1))
  })
}

async function rblocks(args: string[], input = '') {
  const child = spawn('sh', ['-c', `${RBLOCKS_CLI} "$@"`, 'rblocks', ...args], {
    cwd: ROOT,
    stdio: ['pipe', 'pipe', 'inherit'],
  })
  let output = ''
  child.stdout.on('data', (chunk: Buffer) => {
    output += chunk.toString()
  })
  child.stdin.end(input)
  const code = await exitOf(child)
  if (code !== 0) {
    throw new Error(`rblocks ${args.slice(0, 2).join(' ')} exited with ${code}`)
  }
  return output.trim().split('\n').at(-1) ?? ''
}

async function secretOf(args: string[]) {
  const created = JSON.parse(await rblocks(args)) as {
    clientSecret: string | null
  }
  const secret = created.clientSecret ?? ''
  if (process.env['GITHUB_ACTIONS']) console.log(`::add-mask::${secret}`)
  return secret
}

function createClient(id: string, ...extra: string[]) {
  return [
    'oauth-client',
    'create',
    '--replace',
    '--json',
    '--client-id',
    id,
    ...extra,
  ]
}

function appClient(id: string, scopes: string, ...extra: string[]) {
  return createClient(
    id,
    '--kind',
    'app',
    '--application-type',
    'native',
    '--scopes',
    scopes,
    '--redirect-uri',
    REDIRECT,
    ...extra,
  )
}

async function provision(user: Login) {
  const [machine, confidential] = await Promise.all([
    secretOf(createClient('mcpjam-machine')),
    secretOf(appClient('mcpjam-confidential', 'content:read,asset:read')),
    rblocks(
      appClient(
        'mcpjam-public',
        'content:read,asset:read,offline_access',
        '--public',
      ),
    ),
    rblocks(
      [
        'user',
        'create',
        '--email',
        user.email,
        '--role',
        'admin',
        '--password-stdin',
        '--exists-ok',
      ],
      user.password,
    ),
  ])
  return { machine, confidential }
}

function interactive(redirect: string) {
  return [
    '--auth-mode',
    'interactive',
    '--print-url',
    '--redirect-url',
    redirect,
    '--step-timeout',
    '60000',
    '--verify-tools',
  ]
}

function preregistered(id: string, ...extra: string[]) {
  return ['--registration', 'preregistered', '--client-id', id, ...extra]
}

function variantsFor(secrets: { machine: string; confidential: string }) {
  const variants: Record<string, string[]> = {
    'client-credentials': [
      ...preregistered('mcpjam-machine', '--client-secret', secrets.machine),
      '--auth-mode',
      'client_credentials',
      '--verify-call-tool',
      'list_audit_log',
    ],
    dcr: ['--registration', 'dcr', ...interactive(REDIRECT)],
    'preregistered-public': [
      ...preregistered('mcpjam-public'),
      ...interactive(REDIRECT),
    ],
    'preregistered-confidential': [
      ...preregistered(
        'mcpjam-confidential',
        '--client-secret',
        secrets.confidential,
      ),
      ...interactive(REDIRECT),
    ],
    cimd: ['--registration', 'cimd', ...interactive(CIMD_REDIRECT)],
  }
  const requested = new Set(process.argv.slice(2))
  return Object.entries(variants).filter(([name]) =>
    requested.size > 0 ? requested.has(name) : name !== 'cimd',
  )
}

async function consent(browser: Browser, user: Login, url: string) {
  const context = await browser.newContext({ ignoreHTTPSErrors: true })
  const page = await context.newPage()
  await page.goto(url)
  const emailField = page.getByLabel('E-Mail-Address')
  const authorize = page.getByRole('button', { name: 'Authorize', exact: true })
  await emailField.or(authorize).first().waitFor()
  if (await emailField.isVisible()) {
    await emailField.fill(user.email)
    await page.getByLabel('Password', { exact: true }).fill(user.password)
    await page.getByRole('button', { name: 'Login', exact: true }).click()
  }
  await authorize.click()
  await page.waitForURL(
    (target) => target.protocol === 'http:' && target.hostname === 'localhost',
  )
  await context.close()
}

async function run(
  browser: Browser,
  user: Login,
  name: string,
  args: string[],
) {
  const child = spawn(
    'npx',
    [
      '--prefer-offline',
      '-y',
      MCPJAM_CLI,
      '--no-telemetry',
      'oauth',
      'conformance',
      '--url',
      MCP_URL,
      '--protocol-version',
      PROTOCOL,
      '--conformance-checks',
      '--reporter',
      'junit-xml',
      ...args,
    ],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  child.stdout.pipe(createWriteStream(join(REPORTS, `${name}.xml`)))
  const consents: Promise<void>[] = []
  createInterface({ input: child.stderr }).on('line', (line) => {
    process.stderr.write(`[${name}] ${line}\n`)
    const url = CONSENT_URL.exec(line)?.[1]
    if (!url) return
    consents.push(
      consent(browser, user, url).catch((error: unknown) => {
        process.stderr.write(`[${name}] consent failed: ${String(error)}\n`)
        child.kill()
      }),
    )
  })
  const code = await exitOf(child)
  await Promise.all(consents)
  return code
}

await mkdir(REPORTS, { recursive: true })
process.on('SIGINT', () => {
  stopStack()
  process.exit(130)
})
const user = login()
try {
  if (!(await stackReady())) {
    if (process.env['CI']) throw new Error(`No stack answers at ${MCP_URL}.`)
    await startStack()
  }
  const variants = variantsFor(await provision(user))
  const browser = await chromium.launch()
  const failed: string[] = []
  try {
    for (const [name, args] of variants) {
      // oxlint-disable-next-line no-await-in-loop -- the variants share the callback port
      if ((await run(browser, user, name, args)) !== 0) failed.push(name)
    }
  } finally {
    await browser.close()
  }
  console.log(
    failed.length === 0
      ? `All ${variants.length} conformance runs passed; reports in ${REPORTS}.`
      : `Failed: ${failed.join(', ')}; reports in ${REPORTS}.`,
  )
  process.exitCode = failed.length === 0 ? 0 : 1
} finally {
  stopStack()
}
