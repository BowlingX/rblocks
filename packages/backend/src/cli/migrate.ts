import { parseCliArgs } from '@rblocks/cli-kit'

export const help = (cmd: string) => `Usage: ${cmd} [--current]

Apply the migrations that have not run yet (migrations/committed). They are
hash-tracked and lock-protected, so re-running is safe.

Options:
  --current   For development: also run the migration being written in
              migrations/current, whenever its content changed.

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

export async function applyMigrations(options: { current: boolean }) {
  const { current, migrate } = await import('graphile-migrate')
  const apply = options.current ? current : migrate
  await apply(migrationSettings())
}

export async function run(argv: string[]) {
  await applyMigrations(parseMigrateArgs(argv))
}
