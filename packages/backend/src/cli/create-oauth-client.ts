import type { ApplicationType } from '@rblocks/core/auth-actions'

import {
  ConflictError,
  isInteractive,
  parseCliArgs,
  promptText,
  splitList,
  usageError,
} from '@rblocks/cli-kit'

import {
  assertValidScopes,
  createAuthorizationCodeClient,
  createClientCredentialsClient,
  generateClientId,
} from '../lib/oauth-clients/create-client.js'
import {
  APP_CLIENT_SCOPES,
  IDENTITY_SCOPES,
  MACHINE_CLIENT_SCOPES,
} from '../lib/oauth-scopes.js'
import { PROG } from './lib/prog.js'

export const help = `Usage: ${PROG} create-oauth-client [options]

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
  SECRET=$(${PROG} create-oauth-client --client-id frontend)

Requires the full backend environment (database configuration).
`

export type ClientKind = 'machine' | 'app'

export function resolveKind(raw?: string): ClientKind {
  if (raw === undefined || raw === 'machine') return 'machine'
  if (raw === 'app') return 'app'
  throw usageError(new Error('--kind expects "machine" or "app"'))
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
  throw usageError(new Error('--application-type expects "web" or "native"'))
}

interface ClientResult {
  clientId: string
  clientSecret: string | null
  created: boolean
}

function printClient(result: ClientResult, scopes: string[], json: boolean) {
  process.stderr.write(
    `${result.created ? 'Created' : 'Replaced'} OAuth client ${result.clientId} with scopes ${scopes.join(', ')}\n`,
  )
  if (json) {
    process.stdout.write(
      `${JSON.stringify({ clientId: result.clientId, clientSecret: result.clientSecret })}\n`,
    )
    return
  }
  if (!result.clientSecret) {
    process.stderr.write('Public client: it authenticates with PKCE alone.\n')
    return
  }
  process.stderr.write('Client secret (shown once, store it now):\n')
  process.stdout.write(`${result.clientSecret}\n`)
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
}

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
  }
}

function createClient(
  authPool: Parameters<typeof createClientCredentialsClient>[0],
  { kind, ...common }: ClientRequest,
  values: Values,
): Promise<ClientResult> {
  if (kind === 'app') {
    return createAuthorizationCodeClient(authPool, {
      ...common,
      applicationType: resolveApplicationType(values['application-type']),
      confidential: values.public !== true,
      skipConsent: values['skip-consent'] === true,
    })
  }
  return createClientCredentialsClient(authPool, {
    ...common,
    replace: values.replace === true,
  })
}

export async function run(argv: string[]) {
  const values = parseValues(argv)
  const request = await readRequest(values)
  const { authPool } = await import('#pg/pool.js')

  try {
    const result = await createClient(authPool, request, values)
    if (!result.created && values.replace !== true) {
      throw new ConflictError(
        `OAuth client "${result.clientId}" already exists; choose a different --client-id`,
      )
    }
    printClient(result, request.scopes, values.json === true)
  } finally {
    await authPool.end()
  }
}
