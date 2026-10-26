import { parseCliArgs } from '@rblocks/cli-kit'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

export const help = (cmd: string) => `Usage: ${cmd} [--current]

Apply any un-executed committed migrations (migrations/committed). Committed
migrations are hash-tracked and lock-protected, so re-running is safe.

Options:
  --current   Also apply the current uncommitted migration (migrations/current).
              Whenever its content changed since the last run, the whole current
              migration runs again, and it starts by dropping the app schemas.

Required environment variables:
  OWNER_DATABASE_URL
  DB_ROLE_CLIENT
  DB_ROLE_ANON
  DB_ROLE_USER
  DB_ROLE_CLIENT_PASSWORD
`

export function parseMigrateArgs(argv: string[]) {
  const { values } = parseCliArgs({
    args: argv,
    options: { current: { type: 'boolean' } },
  })
  return { current: values.current === true }
}

const CURRENT_RESET_GUARD = 'guards/current-reset.sql'

async function currentHasStatements(folder = 'migrations') {
  const current = path.join(folder, 'current')
  const files = await readdir(current).catch(() => [])
  const bodies = await Promise.all([
    readFile(`${current}.sql`, 'utf8').catch(() => ''),
    ...files
      .filter((file) => file.endsWith('.sql'))
      .map((file) => readFile(path.join(current, file), 'utf8')),
  ])
  return bodies.some(
    (body) =>
      body
        .replaceAll(/\/\*[\s\S]*?\*\//gu, '')
        .replaceAll(/--.*$/gmu, '')
        .trim() !== '',
  )
}

function requiredEnv(name: string) {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

/** The owner connection and the roles the migrations grant to. */
export function migrationEnv() {
  return {
    ownerUrl: requiredEnv('OWNER_DATABASE_URL'),
    client: {
      name: requiredEnv('DB_ROLE_CLIENT'),
      password: requiredEnv('DB_ROLE_CLIENT_PASSWORD'),
    },
    user: requiredEnv('DB_ROLE_USER'),
    anon: requiredEnv('DB_ROLE_ANON'),
  }
}

function migrationSettings() {
  const env = migrationEnv()
  return {
    connectionString: env.ownerUrl,
    placeholders: {
      ':DB_ROLE_CLIENT': env.client.name,
      ':DB_ROLE_ANON': env.anon,
      ':DB_ROLE_USER': env.user,
      ':DB_ROLE_CLIENT_PASSWORD': env.client.password,
    },
  }
}

interface ApplyMigrationsOptions {
  current: boolean
  guardCurrentReset?: boolean
}

export async function applyMigrations(options: ApplyMigrationsOptions) {
  const settings = migrationSettings()
  const { current, migrate } = await import('graphile-migrate')
  if (!options.current) {
    await migrate(settings)
    return
  }
  const guard = options.guardCurrentReset && (await currentHasStatements())
  await current(
    guard ? { ...settings, beforeCurrent: [CURRENT_RESET_GUARD] } : settings,
  )
}

export async function run(argv: string[]) {
  await applyMigrations(parseMigrateArgs(argv))
}
