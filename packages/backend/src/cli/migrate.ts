import { parseCliArgs } from '@rblocks/cli-kit'

import { PROG } from './lib/prog.js'

export const help = `Usage: ${PROG} migrate [--current]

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

function requiredEnv(name: string) {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

export async function run(argv: string[]) {
  const settings = {
    connectionString: requiredEnv('OWNER_DATABASE_URL'),
    placeholders: {
      ':DB_ROLE_CLIENT': requiredEnv('DB_ROLE_CLIENT'),
      ':DB_ROLE_ANON': requiredEnv('DB_ROLE_ANON'),
      ':DB_ROLE_USER': requiredEnv('DB_ROLE_USER'),
      ':DB_ROLE_CLIENT_PASSWORD': requiredEnv('DB_ROLE_CLIENT_PASSWORD'),
    },
  }
  const { current, migrate } = await import('graphile-migrate')
  if (parseMigrateArgs(argv).current) {
    await current(settings)
    return
  }
  await migrate(settings)
}
