import { Client } from 'pg'

export function requireEnv(key: 'DATABASE_URL' | 'ROOT_DATABASE_URL'): string {
  const value = process.env[key]
  if (!value) throw new Error(`${key} is not configured`)
  return value
}

export function databaseNameOf(url: string): string {
  return decodeURIComponent(new URL(url).pathname.slice(1))
}

export function withDatabaseName(url: string, name: string): string {
  const parsed = new URL(url)
  parsed.pathname = `/${name}`
  return parsed.toString()
}

export function templateDatabaseName(url: string): string {
  return `${databaseNameOf(url)}_template`
}

export function quoteIdent(name: string): string {
  return name.replaceAll('"', '""')
}

export async function openAdminClient(): Promise<Client & AsyncDisposable> {
  const client = new Client({
    connectionString: requireEnv('ROOT_DATABASE_URL'),
  })
  await client.connect()
  return Object.assign(client, {
    async [Symbol.asyncDispose]() {
      await client.end()
    },
  })
}

function escapeRegex(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/gu, '\\$&')
}

export async function dropLeftoverWorkerDatabases(
  baseUrl: string,
): Promise<void> {
  const pattern = `^${escapeRegex(databaseNameOf(baseUrl))}_w[0-9]+$`
  await using admin = await openAdminClient()
  const { rows } = await admin.query<{ datname: string }>(
    `select d.datname
       from pg_database d
      where d.datname ~ $1
        and not exists (
          select 1 from pg_stat_activity a where a.datname = d.datname
        )`,
    [pattern],
  )
  const results = await Promise.allSettled(
    rows.map(({ datname }) =>
      admin.query(`drop database if exists "${quoteIdent(datname)}"`),
    ),
  )
  results.forEach((result, index) => {
    if (result.status === 'rejected') {
      console.warn(
        `[database-env] failed to drop leftover database "${rows[index]!.datname}"`,
        result.reason,
      )
    }
  })
}
