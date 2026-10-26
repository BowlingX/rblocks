import { setTimeout as sleep } from 'node:timers/promises'
import { Client } from 'pg'

interface LoginRole {
  name: string
  password: string
}

interface DatabaseLayout {
  database: string
  owner: LoginRole
  client: LoginRole
  user: string
  anon: string
}

interface ProvisionedDatabase {
  createdRoles: string[]
  createdDatabase: boolean
}

const PROVISION_LOCK = 7_310_553
const CONNECT_TIMEOUT_MS = 120_000
const CONNECT_RETRY_MS = 2_000

/** The owner and its database come from `OWNER_DATABASE_URL`; the API's login role from `DB_ROLE_CLIENT`. */
export function databaseLayout({
  ownerUrl,
  ...roles
}: Omit<DatabaseLayout, 'database' | 'owner'> & {
  ownerUrl: string
}): DatabaseLayout {
  const owner = new URL(ownerUrl)
  const database = decodeURIComponent(owner.pathname.slice(1))
  if (!database || !owner.username) {
    throw new Error('OWNER_DATABASE_URL must name a user and a database')
  }
  return {
    database,
    owner: {
      name: decodeURIComponent(owner.username),
      password: decodeURIComponent(owner.password),
    },
    ...roles,
  }
}

const SQLSTATE = /^(?=.*\d)[0-9A-Z]{5}$/u
const RETRIED_SQLSTATES = new Set(['57P03', '53300'])

function isStartingUp(error: unknown) {
  const { code } = error as { code?: unknown }
  return (
    typeof code !== 'string' ||
    !SQLSTATE.test(code) ||
    RETRIED_SQLSTATES.has(code)
  )
}

async function connectWhenReady(
  connectionString: string,
  deadline = Date.now() + CONNECT_TIMEOUT_MS,
): Promise<Client> {
  const client = new Client({ connectionString })
  try {
    await client.connect()
    return client
  } catch (error) {
    await client.end().catch(() => {})
    if (!isStartingUp(error) || Date.now() + CONNECT_RETRY_MS > deadline) {
      throw error
    }
    await sleep(CONNECT_RETRY_MS)
    return connectWhenReady(connectionString, deadline)
  }
}

async function missingRoles(client: Client, names: string[]) {
  const { rows } = await client.query<{ rolname: string }>(
    'select rolname from pg_roles where rolname = any($1)',
    [names],
  )
  const existing = new Set(rows.map((row) => row.rolname))
  return names.filter((name) => !existing.has(name))
}

async function createDatabaseOnce(client: Client, layout: DatabaseLayout) {
  const { rowCount } = await client.query(
    'select from pg_database where datname = $1',
    [layout.database],
  )
  if (rowCount) return false
  await client.query(
    `create database ${client.escapeIdentifier(layout.database)} owner ${client.escapeIdentifier(layout.owner.name)}`,
  )
  return true
}

/** Creates the roles and the database the backend expects and syncs the login passwords; needs a superuser and is safe to repeat. */
export async function provisionDatabase(
  superuserUrl: string,
  layout: DatabaseLayout,
): Promise<ProvisionedDatabase> {
  const client = await connectWhenReady(superuserUrl)
  const id = (name: string) => client.escapeIdentifier(name)
  try {
    await client.query('select pg_advisory_lock($1)', [PROVISION_LOCK])
    const createdRoles = await missingRoles(client, [
      layout.owner.name,
      layout.client.name,
      layout.anon,
      layout.user,
    ])
    await client.query(
      [
        ...createdRoles.map((name) => `create role ${id(name)}`),
        ...[layout.owner, layout.client].map(
          (role) =>
            `alter role ${id(role.name)} login password ${client.escapeLiteral(role.password)}`,
        ),
        `grant ${id(layout.anon)} to ${id(layout.user)}`,
        `grant ${id(layout.user)} to ${id(layout.client.name)}`,
      ].join(';\n'),
    )
    const createdDatabase = await createDatabaseOnce(client, layout)
    await client.query(
      [
        `revoke all on database ${id(layout.database)} from public`,
        `grant connect on database ${id(layout.database)} to ${id(layout.client.name)}`,
      ].join(';\n'),
    )
    return { createdRoles, createdDatabase }
  } finally {
    await client.end()
  }
}
