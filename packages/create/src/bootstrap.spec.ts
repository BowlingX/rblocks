import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, test } from 'vitest'

import type { RunOptions, Runner } from './run.ts'
import type { StepId } from './steps.ts'

import { bootstrap, parseClientJson } from './bootstrap.ts'
import { DEFAULT_PORTS } from './stack.ts'

interface Call {
  args: string[]
  options: RunOptions
}

interface Outcome {
  status: number
  stdout?: string
  stderr?: string
}

const commandOf = (args: string[]) =>
  (args[1] === 'run' ? args[5] : args[1]) ?? ''

/** A list answers successive calls of its command in order. */
function fakeRunner(outcomes: Record<string, Outcome | Outcome[]> = {}) {
  const calls: Call[] = []
  const run: Runner = (_command, args, options) => {
    calls.push({ args, options })
    const outcome = outcomes[commandOf(args)]
    return {
      stdout: '',
      stderr: '',
      status: 0,
      ...(Array.isArray(outcome) ? outcome.shift() : outcome),
    }
  }
  return { calls, run }
}

function project() {
  const dir = mkdtempSync(path.join(tmpdir(), 'bootstrap-'))
  writeFileSync(
    path.join(dir, '.env'),
    'BLOCKS_SELF_URL=http://localhost:3000\n# BLOCKS_OAUTH_CLIENT_ID=\n# BLOCKS_OAUTH_CLIENT_SECRET=\n# BLOCKS_MCP_CLIENT_ID=\n# BLOCKS_MCP_CLIENT_SECRET=\n',
  )
  return dir
}

const healthy = () =>
  Promise.resolve(
    new Response(JSON.stringify({ status: 'ok', version: '0.3.2' })),
  )

function options(dir: string, run: Runner, fetchFn = healthy) {
  return {
    dir,
    appName: 'my-site',
    admin: { email: 'admin@example.com', password: 'hunter22' },
    oauthClientId: 'my-site-web',
    ports: DEFAULT_PORTS,
    run,
    log: () => {},
    once: async (_id: StepId, work: () => unknown) => {
      await work()
    },
    fetchFn: fetchFn as unknown as typeof fetch,
    sleep: () => Promise.resolve(),
  }
}

const clientJson = {
  status: 0,
  stdout: 'status\n{"clientId":"my-site-web","clientSecret":"s3cret"}\n',
}

const mcpClientJson = {
  status: 0,
  stdout: '{"clientId":"my-site-mcp","clientSecret":"mcp-s3cret"}\n',
}

describe('bootstrap', () => {
  test('runs migrate, create-user, creates the web and MCP clients and starts the backend', async () => {
    const dir = project()
    const { calls, run } = fakeRunner({
      'create-oauth-client': [clientJson, mcpClientJson],
    })
    expect(await bootstrap(options(dir, run))).toBe('0.3.2')
    expect(calls.map((call) => call.args.join(' '))).toEqual([
      'compose up -d --wait postgres',
      'compose exec -T postgres sh /docker-entrypoint-initdb.d/01-rblocks.sh',
      'compose up -d pod postgres rustfs rustfs-init imgproxy mailcrab jaeger',
      'compose run --rm -T backend provision --skip-cors',
      'compose run --rm -T backend reset-jwks',
      'compose run --rm -T backend create-user --email admin@example.com --role admin --password-stdin --exists-ok',
      'compose run --rm -T backend create-oauth-client --client-id my-site-web --name my-site web --scopes content:read_published,content:read,publish:read,schema:sync --replace --json',
      'compose run --rm -T backend create-oauth-client --kind resource-server --client-id my-site-mcp --name my-site MCP --replace --json',
      'compose up -d backend',
    ])
    expect(calls[5]?.options.input).toBe('hunter22')
    expect(calls[6]?.options.capture).toBe(true)
    expect(readFileSync(path.join(dir, '.env'), 'utf8')).toBe(
      'BLOCKS_SELF_URL=http://localhost:3000\nBLOCKS_OAUTH_CLIENT_ID=my-site-web\nBLOCKS_OAUTH_CLIENT_SECRET=s3cret\nBLOCKS_MCP_CLIENT_ID=my-site-mcp\nBLOCKS_MCP_CLIENT_SECRET=mcp-s3cret\n',
    )
  })

  test('surfaces create-oauth-client failures', async () => {
    const { run } = fakeRunner({
      'create-oauth-client': { status: 1, stderr: 'Invalid scopes: nope' },
    })
    await expect(bootstrap(options(project(), run))).rejects.toThrow(
      'Invalid scopes: nope',
    )
  })

  test('fails when a compose step fails', async () => {
    const { run } = fakeRunner({ provision: { status: 1 } })
    await expect(bootstrap(options(project(), run))).rejects.toThrow(
      'provision --skip-cors failed',
    )
  })

  test('gives up when the backend never becomes healthy', async () => {
    const { run } = fakeRunner({ 'create-oauth-client': clientJson })
    let clock = 0
    const never = () => Promise.reject(new Error('ECONNREFUSED'))
    await expect(
      bootstrap({
        ...options(project(), run, never),
        now: () => (clock += 70_000),
      }),
    ).rejects.toThrow('did not become healthy')
  })
})

describe('parseClientJson', () => {
  test('takes the last line and validates the shape', () => {
    expect(
      parseClientJson('noise\n{"clientId":"a","clientSecret":"b"}\n'),
    ).toEqual({ clientId: 'a', clientSecret: 'b' })
    expect(() => parseClientJson('{"clientId":"a"}')).toThrow(
      'client id and secret',
    )
    expect(() => parseClientJson('')).toThrow('client id and secret')
  })
})
