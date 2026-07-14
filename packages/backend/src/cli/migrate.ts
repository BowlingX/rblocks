import { current } from 'graphile-migrate'

import { PROG } from './lib/usage.js'

export const help = `Usage: ${PROG} migrate

Apply any un-executed committed migrations (migrations/committed), then the
current uncommitted migration (migrations/current).

Required environment variables:
  OWNER_DATABASE_URL
  DB_ROLE_CLIENT
  DB_ROLE_ANON
  DB_ROLE_USER
  DB_ROLE_CLIENT_PASSWORD
`

function requiredEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

export async function run(): Promise<void> {
  await current({
    connectionString: requiredEnv('OWNER_DATABASE_URL'),
    placeholders: {
      ':DB_ROLE_CLIENT': requiredEnv('DB_ROLE_CLIENT'),
      ':DB_ROLE_ANON': requiredEnv('DB_ROLE_ANON'),
      ':DB_ROLE_USER': requiredEnv('DB_ROLE_USER'),
      ':DB_ROLE_CLIENT_PASSWORD': requiredEnv('DB_ROLE_CLIENT_PASSWORD'),
    },
  })
}
