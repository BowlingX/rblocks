import type { Pool } from 'pg'

import { parseCliArgs, status, UsageError } from '@rblocks/cli-kit'
import { NATIVE_APP_CLIENT_ID } from '@rblocks/core/auth-actions'

import type { AppAuthInstance } from '#lib/auth.js'

import { HOST_APP_CLIENT_SCOPES } from '#lib/oauth-scopes.js'
import { databaseLayout, provisionDatabase } from '#lib/provision/database.js'
import { createVerifiedUser } from '#lib/users/create-user.js'
import { localPart } from '#lib/users/local-part.js'

import { withAuth, withAuthPool } from './lib/db.js'
import { applyMigrations, migrationEnv } from './migrate.js'

export const help = (cmd: string) => `Usage: ${cmd} [options]

Bring a deployment in line with its environment. Every step is idempotent, so
it is meant to run before each deploy, e.g. as a pre-deploy command:

  1. Database: with PROVISION_SUPERUSER_DATABASE_URL, create the owner, client,
     user and anonymous roles and the database, and sync the login passwords
     from OWNER_DATABASE_URL and DB_ROLE_CLIENT_PASSWORD.
  2. Migrations: apply committed migrations and migrations/current. A current
     migration that changed since it was applied is refused, because running it
     again drops the app schemas with all content, users and OAuth clients.
  3. Admin: with PROVISION_ADMIN_EMAIL and PROVISION_ADMIN_PASSWORD, create that
     admin unless the email exists; an existing password is never changed.
  4. OAuth clients: the native editor's built-in public client, which asks
     for consent unless --native-app-skip-consent is given; with
     BLOCKS_NATIVE_CLIENT_ID naming another client, only a check that it is a
     native app with Session handoff, created under Administration > OAuth
     clients; with
     BLOCKS_OAUTH_CLIENT_ID and BLOCKS_OAUTH_CLIENT_SECRET, the site's machine
     client; with BLOCKS_MCP_CLIENT_ID and BLOCKS_MCP_CLIENT_SECRET, the MCP
     resource server. The secrets come from the environment, and a client
     whose secret or grant differs is replaced.
  5. Storage: when object storage is configured, replace the bucket's CORS
     rules with one that lets TRUSTED_ORIGINS upload.

It never resets the JWT signing keys.

Options:
  --allow-schema-reset  Run a changed current migration anyway, deleting all
                        content, users and OAuth clients
                        (or PROVISION_ALLOW_SCHEMA_RESET=true)
  --native-app-client-id <id>
                        The native app's client (or BLOCKS_NATIVE_CLIENT_ID;
                        default: ${NATIVE_APP_CLIENT_ID})
  --native-app-skip-consent
                        Sign people in to the built-in native client without the
                        consent screen; only safe once it uses a claimed HTTPS
                        callback (or PROVISION_NATIVE_APP_SKIP_CONSENT=true)
  --skip-cors           Leave the bucket's CORS rules alone

Requires the full backend environment plus the migrate variables
(OWNER_DATABASE_URL, DB_ROLE_CLIENT, DB_ROLE_ANON, DB_ROLE_USER and
DB_ROLE_CLIENT_PASSWORD).
`

interface ClientCredentials {
  clientId: string
  clientSecret: string
}

interface ProvisionPlan {
  superuserUrl: string | undefined
  allowSchemaReset: boolean
  nativeAppClientId: string
  nativeAppSkipConsent: boolean
  skipCors: boolean
  admin: { email: string; password: string } | undefined
  siteClient: ClientCredentials | undefined
  mcpClient: ClientCredentials | undefined
}

type Env = Record<string, string | undefined>

function pair(env: Env, first: string, second: string) {
  const [a, b] = [env[first], env[second]]
  if (!a && !b) return
  if (!a || !b) {
    throw new UsageError(`Set both ${first} and ${second}, or neither`)
  }
  return [a, b] as const
}

function credentials(env: Env, id: string, secret: string) {
  const values = pair(env, id, secret)
  return values && { clientId: values[0], clientSecret: values[1] }
}

/** Reads every flag and variable before the database is touched, so a bad combination is a usage error. */
export function parseProvisionArgs(
  argv: string[],
  env: Env = process.env,
): ProvisionPlan {
  const { values } = parseCliArgs({
    args: argv,
    options: {
      'allow-schema-reset': { type: 'boolean' },
      'native-app-client-id': { type: 'string' },
      'native-app-skip-consent': { type: 'boolean' },
      'skip-cors': { type: 'boolean' },
    },
  })
  const admin = pair(env, 'PROVISION_ADMIN_EMAIL', 'PROVISION_ADMIN_PASSWORD')
  const nativeAppClientId =
    values['native-app-client-id'] ||
    env['BLOCKS_NATIVE_CLIENT_ID'] ||
    NATIVE_APP_CLIENT_ID
  const nativeAppSkipConsent =
    values['native-app-skip-consent'] === true ||
    env['PROVISION_NATIVE_APP_SKIP_CONSENT'] === 'true'
  if (nativeAppSkipConsent && nativeAppClientId !== NATIVE_APP_CLIENT_ID) {
    throw new UsageError(
      `--native-app-skip-consent configures the built-in native client; set it on ${nativeAppClientId} in Administration > OAuth clients`,
    )
  }
  return {
    superuserUrl: env['PROVISION_SUPERUSER_DATABASE_URL'] || undefined,
    allowSchemaReset:
      values['allow-schema-reset'] === true ||
      env['PROVISION_ALLOW_SCHEMA_RESET'] === 'true',
    nativeAppClientId,
    nativeAppSkipConsent,
    skipCors: values['skip-cors'] === true,
    admin: admin && { email: admin[0], password: admin[1] },
    siteClient: credentials(
      env,
      'BLOCKS_OAUTH_CLIENT_ID',
      'BLOCKS_OAUTH_CLIENT_SECRET',
    ),
    mcpClient: credentials(
      env,
      'BLOCKS_MCP_CLIENT_ID',
      'BLOCKS_MCP_CLIENT_SECRET',
    ),
  }
}

async function provisionDatabaseFor(superuserUrl: string) {
  const layout = databaseLayout(migrationEnv())
  const result = await provisionDatabase(superuserUrl, layout)
  const created = [
    ...result.createdRoles.map((role) => `role ${role}`),
    ...(result.createdDatabase ? [`database ${layout.database}`] : []),
  ]
  status(
    created.length > 0
      ? `Created ${created.join(', ')}`
      : `Database ${layout.database} and its roles already exist; passwords synced`,
  )
}

async function ensureAdmin(
  auth: AppAuthInstance,
  authPool: Pool,
  admin: NonNullable<ProvisionPlan['admin']>,
) {
  const result = await createVerifiedUser(auth, authPool, {
    email: admin.email,
    role: 'admin',
    name: localPart(admin.email),
    password: admin.password,
  })
  status(
    result.created
      ? `Created admin ${admin.email}`
      : `User ${admin.email} already exists; left unchanged`,
  )
}

function reportClient(clientId: string, changed: boolean) {
  status(
    changed
      ? `Provisioned OAuth client ${clientId}`
      : `OAuth client ${clientId} is up to date`,
  )
}

async function ensureNativeClient(authPool: Pool, plan: ProvisionPlan) {
  const { ensureNativeAppClient, nativeClientProblem } =
    await import('#lib/oauth-clients/ensure-client.js')
  const clientId = plan.nativeAppClientId
  if (clientId === NATIVE_APP_CLIENT_ID) {
    reportClient(
      clientId,
      await ensureNativeAppClient(authPool, {
        skipConsent: plan.nativeAppSkipConsent,
      }),
    )
    return
  }
  const problem = await nativeClientProblem(authPool, clientId)
  status(
    problem
      ? `Native app client ${clientId} ${problem}; create it in Administration > OAuth clients as a Native or desktop app with Session handoff`
      : `Native app client ${clientId} is ready`,
  )
}

async function ensureClients(authPool: Pool, plan: ProvisionPlan) {
  const { ensureMachineClient, ensureResourceServerClient } =
    await import('#lib/oauth-clients/ensure-client.js')
  const { siteClient, mcpClient } = plan
  await ensureNativeClient(authPool, plan)
  if (siteClient) {
    reportClient(
      siteClient.clientId,
      await ensureMachineClient(authPool, {
        ...siteClient,
        name: `${siteClient.clientId} site`,
        scopes: HOST_APP_CLIENT_SCOPES,
      }),
    )
  }
  if (mcpClient) {
    reportClient(
      mcpClient.clientId,
      await ensureResourceServerClient(authPool, {
        ...mcpClient,
        name: `${mcpClient.clientId} MCP`,
      }),
    )
  }
}

async function applyStorageCors() {
  const [
    { config },
    { isStorageConfigured, storageConfig },
    { applyBucketCors },
  ] = await Promise.all([
    import('#config.js'),
    import('#lib/storage/index.js'),
    import('#lib/storage/bucket-cors.js'),
  ])
  if (!isStorageConfigured()) {
    status('Object storage is not configured; skipped CORS')
    return
  }
  if (config.TRUSTED_ORIGINS.length === 0) {
    status('TRUSTED_ORIGINS is empty; skipped CORS')
    return
  }
  const storage = storageConfig()
  await applyBucketCors(storage, config.TRUSTED_ORIGINS)
  status(
    `Bucket ${storage.bucket} accepts uploads from ${config.TRUSTED_ORIGINS.join(', ')}`,
  )
}

function ensureAccounts(plan: ProvisionPlan) {
  const { admin } = plan
  if (!admin) return withAuthPool((authPool) => ensureClients(authPool, plan))
  return withAuth(async (auth, authPool) => {
    await ensureAdmin(auth, authPool, admin)
    await ensureClients(authPool, plan)
  })
}

export async function run(argv: string[]) {
  const plan = parseProvisionArgs(argv)
  if (plan.superuserUrl) await provisionDatabaseFor(plan.superuserUrl)
  await applyMigrations({
    current: true,
    guardCurrentReset: !plan.allowSchemaReset,
  })
  status('Migrations are up to date')
  await ensureAccounts(plan)
  if (!plan.skipCors) await applyStorageCors()
}
