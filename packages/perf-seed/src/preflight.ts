import { config } from '@rblocks/backend/config'
import { isStorageConfigured } from '@rblocks/backend/lib/storage'
import { pool } from '@rblocks/backend/pg/pool'

import type { SeedActor } from './db.js'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])

const RESET_HINT = `Recreate the local database first (drops all data; close other connections such as TablePlus):
  pnpm --filter @rblocks/backend migrate reset --erase
  pnpm --filter @rblocks/backend migrate-apply
  pnpm --filter @rblocks/backend fixtures:import
Objects of earlier seeds stay in the bucket; recreate the rustfs-data volume to reclaim the space.`

function env(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

async function assertEmpty() {
  const { rows } = await pool.query<{ seeded: boolean }>(
    `select exists (select 1 from app_public.document)
         or exists (select 1 from app_public.collection_item)
         or exists (select 1 from app_public.asset)
         or exists (select 1 from app_public.publish) as seeded`,
  )
  if (rows[0]?.seeded) {
    throw new Error(`The database already holds content.\n${RESET_HINT}`)
  }
}

async function assertNoBackend() {
  const { rows } = await pool.query<{ count: number }>(
    `select count(*)::int as count from pg_stat_activity
     where datname = current_database() and usename = $1`,
    [env('DB_ROLE_CLIENT')],
  )
  if (rows[0]?.count) {
    throw new Error(
      'A backend is connected to this database; stop it so its worker does not take the seed jobs.',
    )
  }
}

async function fixturesAdmin(): Promise<SeedActor> {
  const { rows } = await pool.query<{ id: string; name: string }>(
    `select id, name from app_auth."user" where email = $1 and role = 'admin'`,
    [env('FIXTURES_USERNAME')],
  )
  const admin = rows[0]
  if (!admin) throw new Error(`No fixtures admin.\n${RESET_HINT}`)
  return {
    userId: admin.id,
    email: env('FIXTURES_USERNAME'),
    name: admin.name,
    role: 'admin',
    clientId: null,
  }
}

/** Refuses anything but an empty local database with storage; returns the fixtures admin and machine client. */
export async function preflight({ allowRemote }: { allowRemote: boolean }) {
  const { hostname } = new URL(config.DATABASE_URL)
  if (!allowRemote && !LOCAL_HOSTS.has(hostname)) {
    throw new Error(
      `Refusing to seed ${hostname}; pass --allow-remote to seed a non-local database.`,
    )
  }
  if (!isStorageConfigured()) {
    throw new Error('Object storage is not configured (S3_* variables).')
  }
  await assertEmpty()
  await assertNoBackend()
  return {
    admin: await fixturesAdmin(),
    machineClientId: env('FIXTURES_OAUTH_CLIENT_ID'),
  }
}
