import type { ApplicationType } from '@rblocks/core/auth-actions'
import type { Pool } from 'pg'

import {
  ConflictError,
  emit,
  emitJson,
  isInteractive,
  oneOfError,
  parseCliArgs,
  promptText,
  splitList,
  status,
  usageError,
} from '@rblocks/cli-kit'

import type { CreateAppClientResult } from '#lib/oauth-clients/create-client.js'
import type { OauthClientSpec } from '#lib/oauth-clients/schema.js'

import { generateClientId } from '#lib/oauth-ids.js'
import {
  APP_CLIENT_SCOPES,
  assertValidScopes,
  IDENTITY_SCOPES,
  MACHINE_CLIENT_SCOPES,
} from '#lib/oauth-scopes.js'

import { withAuthPool } from '../lib/db.js'
import { PROG } from '../lib/prog.js'

export const help = `Usage: ${PROG} oauth-client create [options]

Create an OAuth client. A machine client uses the client_credentials grant; an
app client signs users in through the authorization-code flow and needs at
least one redirect URI. The client secret is generated and printed exactly
once; store it securely. A public app client has no secret at all.
Fails with exit code 3 if the client id already exists, unless --replace is given.

Options:
  --kind <machine|app>  Client kind (default: machine)
  --client-id <id>      Client id (default: generated; prompted when interactive)
  --name <name>         Display name (default: client id)
  --scopes <scopes>     Comma-separated scopes (machine default: ${MACHINE_CLIENT_SCOPES.join(',')}; app default: ${IDENTITY_SCOPES.join(',')})
  --redirect-uri <uri>  Redirect URI, repeatable (required for --kind app)
  --application-type <web|native>  App clients: redirect policy (default: web)
  --public              App clients: no secret, PKCE only
  --skip-consent        App clients: skip the consent screen (first-party apps)
  --replace             Rotate the secret and update an existing client instead of failing
  --json                Print {"clientId","clientSecret"} as JSON on stdout

Status messages go to stderr; only the secret (or JSON) is written to stdout:
  SECRET=$(${PROG} oauth-client create --client-id frontend)

Requires the full backend environment (database configuration).
`

export type ClientKind = OauthClientSpec['kind']

export function resolveKind(raw?: string): ClientKind {
  if (raw === undefined || raw === 'machine') return 'machine'
  if (raw === 'app') return 'app'
  throw oneOfError('--kind', ['machine', 'app'])
}

export function resolveScopes(raw?: string, kind: ClientKind = 'machine') {
  const defaults = kind === 'app' ? IDENTITY_SCOPES : MACHINE_CLIENT_SCOPES
  const scopes = raw === undefined ? [...defaults] : splitList(raw)
  try {
    assertValidScopes(
      scopes,
      kind === 'app' ? APP_CLIENT_SCOPES : MACHINE_CLIENT_SCOPES,
    )
  } catch (error) {
    throw usageError(error)
  }
  return scopes
}

export function resolveApplicationType(raw?: string): ApplicationType {
  if (raw === undefined || raw === 'web') return 'web'
  if (raw === 'native') return 'native'
  throw oneOfError('--application-type', ['web', 'native'])
}

function printClient(
  result: CreateAppClientResult,
  scopes: string[],
  json: boolean,
) {
  status(
    `${result.created ? 'Created' : 'Replaced'} OAuth client ${result.clientId} with scopes ${scopes.join(', ')}`,
  )
  if (json) {
    emitJson({ clientId: result.clientId, clientSecret: result.clientSecret })
    return
  }
  if (!result.clientSecret) {
    status('Public client: it authenticates with PKCE alone.')
    return
  }
  status('Client secret (shown once, store it now):')
  emit(result.clientSecret)
}

function parseValues(argv: string[]) {
  return parseCliArgs({
    args: argv,
    options: {
      kind: { type: 'string' },
      'client-id': { type: 'string' },
      name: { type: 'string' },
      scopes: { type: 'string' },
      'redirect-uri': { type: 'string', multiple: true },
      'application-type': { type: 'string' },
      public: { type: 'boolean' },
      'skip-consent': { type: 'boolean' },
      replace: { type: 'boolean' },
      json: { type: 'boolean' },
    },
  }).values
}

type Values = ReturnType<typeof parseValues>

interface ClientRequest {
  kind: ClientKind
  clientId: string | undefined
  name: string | undefined
  scopes: string[]
  redirectUris: string[]
  applicationType: ApplicationType
  confidential: boolean
  skipConsent: boolean
  replace: boolean
  json: boolean
}

// Resolved before the database is touched, so a bad value is a usage error.
async function readRequest(values: Values): Promise<ClientRequest> {
  const kind = resolveKind(values.kind)
  const redirectUris = values['redirect-uri'] ?? []
  if (kind === 'app' && redirectUris.length === 0) {
    throw usageError(new Error('--kind app needs at least one --redirect-uri'))
  }
  let clientId = values['client-id']
  if (!clientId && isInteractive()) {
    clientId = await promptText('Client id', generateClientId())
  }
  return {
    kind,
    clientId: clientId || undefined,
    name: values.name,
    scopes: resolveScopes(values.scopes, kind),
    redirectUris,
    applicationType: resolveApplicationType(values['application-type']),
    confidential: values.public !== true,
    skipConsent: values['skip-consent'] === true,
    replace: values.replace === true,
    json: values.json === true,
  }
}

async function createClient(
  authPool: Pool,
  request: ClientRequest,
): Promise<CreateAppClientResult> {
  // Deferred: the writers reach `config.ts` through the configured OAuth resources.
  const { createAuthorizationCodeClient, createClientCredentialsClient } =
    await import('#lib/oauth-clients/create-client.js')
  const { clientId, name, scopes, redirectUris } = request
  const common = { clientId, name, scopes, redirectUris }
  if (request.kind === 'app') {
    return createAuthorizationCodeClient(authPool, {
      ...common,
      applicationType: request.applicationType,
      confidential: request.confidential,
      skipConsent: request.skipConsent,
    })
  }
  return createClientCredentialsClient(authPool, {
    ...common,
    replace: request.replace,
  })
}

export async function run(argv: string[]) {
  const request = await readRequest(parseValues(argv))

  await withAuthPool(async (authPool) => {
    const result = await createClient(authPool, request)
    if (!result.created && !request.replace) {
      throw new ConflictError(
        `OAuth client "${result.clientId}" already exists; choose a different --client-id`,
      )
    }
    printClient(result, request.scopes, request.json)
  })
}
