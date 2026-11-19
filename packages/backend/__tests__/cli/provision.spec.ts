import { NATIVE_APP_CLIENT_ID } from '@rblocks/core/auth-actions'
import { randomBytes } from 'node:crypto'
import { Client } from 'pg'
import { afterAll, afterEach, describe, expect, test, vi } from 'vitest'

import { applyMigrations } from '#cli/migrate.js'
import { run } from '#cli/provision.js'
import { HOST_APP_CLIENT_SCOPES } from '#lib/oauth-scopes.js'
import { databaseLayout, provisionDatabase } from '#lib/provision/database.js'

import {
  openAdminClient,
  requireEnv,
  withDatabaseName,
} from '../../vite-database-urls.js'
import { openOwnerClient } from '../helpers/pg-session.js'
import { uniqueId } from '../helpers/utils.js'

const rootUrl = requireEnv('ROOT_DATABASE_URL')
const suffix = randomBytes(4).toString('hex')
const names = {
  database: `provision_${suffix}`,
  owner: `provision_owner_${suffix}`,
  client: `provision_client_${suffix}`,
  user: `provision_user_${suffix}`,
  anon: `provision_anon_${suffix}`,
}

function urlFor(role: string, password: string) {
  const url = new URL(withDatabaseName(rootUrl, names.database))
  url.username = role
  url.password = password
  return url.toString()
}

function captureStatus() {
  const lines: string[] = []
  vi.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
    lines.push(String(chunk).trim())
    return true
  })
  return lines
}

const layoutWith = (clientPassword: string) =>
  databaseLayout({
    ownerUrl: urlFor(names.owner, 'owner-secret'),
    client: { name: names.client, password: clientPassword },
    user: names.user,
    anon: names.anon,
  })

async function query<T extends object>(url: string, text: string) {
  const client = new Client({ connectionString: url })
  await client.connect()
  try {
    return (await client.query<T>(text)).rows
  } finally {
    await client.end()
  }
}

afterAll(async () => {
  await using admin = await openAdminClient()
  await admin.query(
    `drop database if exists ${admin.escapeIdentifier(names.database)} with (force)`,
  )
  for (const role of [names.client, names.user, names.anon, names.owner]) {
    await admin.query(`drop role if exists ${admin.escapeIdentifier(role)}`)
  }
}, 60_000)

describe('provisionDatabase', () => {
  test('creates the roles and the database once', async () => {
    await expect(
      provisionDatabase(rootUrl, layoutWith('client-secret')),
    ).resolves.toEqual({
      createdRoles: [names.owner, names.client, names.anon, names.user],
      createdDatabase: true,
    })
    await expect(
      provisionDatabase(rootUrl, layoutWith('client-secret')),
    ).resolves.toEqual({ createdRoles: [], createdDatabase: false })
  })

  test('fails at once on a wrong superuser password', async () => {
    const wrong = new URL(rootUrl)
    wrong.password = 'not-the-password'
    await expect(
      provisionDatabase(wrong.toString(), layoutWith('client-secret')),
    ).rejects.toThrow('password authentication failed')
  }, 5000)

  test('hands the database to the owner and lets the client in with the synced password', async () => {
    await provisionDatabase(rootUrl, layoutWith('rotated-secret'))

    await expect(
      query(
        urlFor(names.owner, 'owner-secret'),
        'select pg_get_userbyid(datdba) as owner from pg_database where datname = current_database()',
      ),
    ).resolves.toEqual([{ owner: names.owner }])
    await expect(
      query(
        urlFor(names.client, 'rotated-secret'),
        `select current_user as role, pg_has_role('${names.anon}', 'member') as anon`,
      ),
    ).resolves.toEqual([{ role: names.client, anon: true }])
  })
})

describe('the current migration reset guard', () => {
  const readCurrent = `select content from graphile_migrate.current where filename = 'current.sql'`

  test('lets an unchanged current migration through', async () => {
    await expect(
      applyMigrations({ current: true, guardCurrentReset: true }),
    ).resolves.toBeUndefined()
  })

  test('refuses to re-run a changed current migration and keeps the schemas', async () => {
    await using owner = await openOwnerClient()
    const [stored] = (
      await owner.client.query<{ content: string }>(readCurrent)
    ).rows
    await owner.client.query(
      `update graphile_migrate.current set content = 'select 1;' where filename = 'current.sql'`,
    )
    try {
      await expect(
        applyMigrations({ current: true, guardCurrentReset: true }),
      ).rejects.toThrow('drops the app schemas')

      expect((await owner.client.query(readCurrent)).rows).toEqual([
        { content: 'select 1;' },
      ])
      const { rowCount } = await owner.client.query(
        `select from pg_namespace where nspname = 'app_public'`,
      )
      expect(rowCount).toBe(1)
    } finally {
      await owner.client.query(
        `update graphile_migrate.current set content = $1 where filename = 'current.sql'`,
        [stored!.content],
      )
    }
  })
})

describe('rblocks provision', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  test('provisions the admin and the OAuth clients, then finds nothing to do', async () => {
    const env = {
      PROVISION_ADMIN_EMAIL: `${uniqueId('admin')}@example.com`,
      PROVISION_ADMIN_PASSWORD: 'Provisioned-admin-1',
      BLOCKS_OAUTH_CLIENT_ID: uniqueId('site'),
      BLOCKS_OAUTH_CLIENT_SECRET: 'site-from-the-environment',
      BLOCKS_MCP_CLIENT_ID: uniqueId('mcp'),
      BLOCKS_MCP_CLIENT_SECRET: 'mcp-from-the-environment',
    }
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value)
    const lines = captureStatus()

    for (let deploy = 0; deploy < 2; deploy++) {
      vi.resetModules()
      await run(['--skip-cors'])
    }

    expect(lines).toEqual([
      'Migrations are up to date',
      `Created admin ${env.PROVISION_ADMIN_EMAIL}`,
      `Provisioned OAuth client ${NATIVE_APP_CLIENT_ID}`,
      `Provisioned OAuth client ${env.BLOCKS_OAUTH_CLIENT_ID}`,
      `Provisioned OAuth client ${env.BLOCKS_MCP_CLIENT_ID}`,
      'Migrations are up to date',
      `User ${env.PROVISION_ADMIN_EMAIL} already exists; left unchanged`,
      `OAuth client ${NATIVE_APP_CLIENT_ID} is up to date`,
      `OAuth client ${env.BLOCKS_OAUTH_CLIENT_ID} is up to date`,
      `OAuth client ${env.BLOCKS_MCP_CLIENT_ID} is up to date`,
    ])
    await using owner = await openOwnerClient()
    const { rows } = await owner.client.query(
      `select
         (select role from app_auth."user" where email = $1) as role,
         (select scopes from app_auth."oauthClient" where "clientId" = $2) as scopes,
         (select "skipConsent" from app_auth."oauthClient" where "clientId" = $3) as "nativeSkipConsent"`,
      [
        env.PROVISION_ADMIN_EMAIL,
        env.BLOCKS_OAUTH_CLIENT_ID,
        NATIVE_APP_CLIENT_ID,
      ],
    )
    expect(rows).toEqual([
      {
        role: 'admin',
        scopes: HOST_APP_CLIENT_SCOPES,
        nativeSkipConsent: false,
      },
    ])
  })

  test('only checks a native app client named in the environment', async () => {
    const clientId = uniqueId('white-label')
    vi.stubEnv('BLOCKS_NATIVE_CLIENT_ID', clientId)
    const lines = captureStatus()

    vi.resetModules()
    await run(['--skip-cors'])

    expect(lines).toContain(
      `Native app client ${clientId} does not exist; create it in Administration > OAuth clients as a Native or desktop app with Session handoff`,
    )
    expect(lines).not.toContain(`Provisioned OAuth client ${clientId}`)
  })

  test('lets the native editor skip consent only when asked to', async () => {
    const lines = captureStatus()

    vi.resetModules()
    await run(['--skip-cors', '--native-app-skip-consent'])

    expect(lines).toContain(`Provisioned OAuth client ${NATIVE_APP_CLIENT_ID}`)
    await using owner = await openOwnerClient()
    const { rows } = await owner.client.query(
      `select "skipConsent" from app_auth."oauthClient" where "clientId" = $1`,
      [NATIVE_APP_CLIENT_ID],
    )
    expect(rows).toEqual([{ skipConsent: true }])
  })
})
