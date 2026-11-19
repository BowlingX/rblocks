import type { Pool } from 'pg'

import {
  ConflictError,
  emit,
  emitJson,
  exclusiveFlagsError,
  isInteractive,
  oneOfError,
  parseCliArgs,
  promptText,
  splitList,
  status,
  usageError,
} from '@rblocks/cli-kit'
import {
  APP_CLIENT_SCOPES,
  type ApplicationType,
  IDENTITY_SCOPES,
  MACHINE_CLIENT_SCOPES,
} from '@rblocks/core/auth-actions'

import type { CreateAppClientResult } from '#lib/oauth-clients/create-client.js'
import type { OauthClientSpec } from '#lib/oauth-clients/schema.js'

import { isClientInputError } from '#lib/oauth-clients/errors.js'
import { CLIENT_ID_PATTERN } from '#lib/oauth-clients/schema.js'
import { assertValidScopes } from '#lib/oauth-clients/scopes.js'
import { generateClientId } from '#lib/oauth-ids.js'

import { withAuthPool } from '../lib/db.js'
import { siblingCommand } from '../lib/dispatch.js'
import { KEY_FLAG_OPTIONS, readKeyFlags } from './key-flags.js'

export const help = (cmd: string) => `Usage: ${cmd} [options]

Create an OAuth client. A machine client uses the client_credentials grant; an
app client signs users in through the authorization-code flow and needs at
least one redirect URI; a resource server, such as a separately hosted MCP
endpoint, exchanges the tokens issued for its resource (RFC 8693). The client
secret is generated and printed exactly once; store it securely. A public app
client has no secret at all.
Fails with exit code 3 if the client id already exists, unless --exists-ok or
--replace is given. To change a client without rotating its secret, use
\`${siblingCommand(cmd, 'update')}\`.

Options:
  --kind <machine|app|resource-server>  Client kind (default: machine)
  --client-id <id>      Client id (default: generated; prompted when interactive)
  --name <name>         Display name (default: client id)
  --scopes <scopes>     Comma-separated scopes (machine default: ${MACHINE_CLIENT_SCOPES.join(',')}; app default: ${IDENTITY_SCOPES.join(',')})
  --redirect-uri <uri>  Redirect URI, repeatable (required for --kind app)
  --application-type <web|native>  App clients: redirect policy (default: web)
  --public              App clients: no secret, PKCE only
  --jwks-file <path>    Machine clients: public JWK Set to sign private_key_jwt assertions with, instead of a secret
  --jwks-uri <url>      Machine clients: https URL serving that JWK Set instead; its origin must be in TRUSTED_ORIGINS
  --skip-consent        App clients: skip the consent screen (first-party apps)
  --session-handoff     Native app clients: let the app trade its access token for a session in its web views
  --resource <url>      Resource servers: an MCP_RESOURCES entry whose tokens it exchanges, repeatable (default: whatever MCP_RESOURCES lists)
  --exists-ok           Exit successfully if the client id exists; nothing changes and no secret is printed
  --replace             Overwrite an existing client's configuration and rotate its secret
  --json                Print {"clientId","clientSecret","created"} as JSON on stdout

Status messages go to stderr; only the secret (or JSON) is written to stdout:
  SECRET=$(${cmd} --client-id frontend)

Safe to repeat in a provisioning job; the secret is printed on the first run only:
  ${cmd} --client-id importer --exists-ok --json

Requires the full backend environment (database configuration).
`

export type ClientKind = OauthClientSpec['kind'] | 'resource-server'

const CLIENT_KINDS: readonly ClientKind[] = [
  'machine',
  'app',
  'resource-server',
]

export function resolveKind(raw = 'machine'): ClientKind {
  const kind = CLIENT_KINDS.find((candidate) => candidate === raw)
  if (!kind) throw oneOfError('--kind', [...CLIENT_KINDS])
  return kind
}

export function resolveScopes(raw?: string, kind: ClientKind = 'machine') {
  if (kind === 'resource-server') {
    if (raw !== undefined) {
      throw usageError(
        new Error('A resource server has no scopes; it exchanges tokens'),
      )
    }
    return []
  }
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

function printExisting(clientId: string, json: boolean) {
  status(`OAuth client ${clientId} already exists; nothing to do`)
  if (json) emitJson({ clientId, clientSecret: null, created: false })
}

function grantSummary(request: ClientRequest) {
  if (request.kind !== 'resource-server') {
    return `with scopes ${request.scopes.join(', ')}`
  }
  return `exchanging tokens for ${request.resources.join(', ') || 'every MCP resource'}`
}

function secretlessNote(kind: ClientKind) {
  return kind === 'app'
    ? 'Public client: it authenticates with PKCE alone.'
    : 'Private key JWT client: it signs its assertions and has no secret.'
}

function printClient(result: CreateAppClientResult, request: ClientRequest) {
  const { clientId, clientSecret, created } = result
  status(
    `${created ? 'Created' : 'Replaced'} OAuth client ${clientId} ${grantSummary(request)}`,
  )
  if (request.json) {
    emitJson({ clientId, clientSecret, created })
    return
  }
  if (!clientSecret) {
    status(secretlessNote(request.kind))
    return
  }
  status('Client secret (shown once, store it now):')
  emit(clientSecret)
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
      'session-handoff': { type: 'boolean' },
      resource: { type: 'string', multiple: true },
      ...KEY_FLAG_OPTIONS,
      'exists-ok': { type: 'boolean' },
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
  resources: string[]
  applicationType: ApplicationType
  confidential: boolean
  skipConsent: boolean
  sessionHandoff: boolean
  jwks: unknown
  jwksUri: string | undefined
  existsOk: boolean
  replace: boolean
  json: boolean
}

const APP_ONLY_FLAGS = [
  'redirect-uri',
  'application-type',
  'public',
  'skip-consent',
  'session-handoff',
] as const

function assertNoAppFlags(values: Values, kind: ClientKind) {
  const given = APP_ONLY_FLAGS.filter((flag) => values[flag] !== undefined)
  if (kind !== 'app' && given.length > 0) {
    throw usageError(
      new Error(
        `${given.map((flag) => `--${flag}`).join(', ')} are for --kind app only`,
      ),
    )
  }
}

function readMachineKeys(values: Values, kind: ClientKind) {
  const hasKeys =
    values['jwks-file'] !== undefined || values['jwks-uri'] !== undefined
  if (kind !== 'machine' && hasKeys) {
    throw usageError(
      new Error('--jwks-file and --jwks-uri are for --kind machine only'),
    )
  }
  return readKeyFlags(values)
}

function readResources(values: Values, kind: ClientKind) {
  const resources = values.resource ?? []
  if (kind !== 'resource-server' && resources.length > 0) {
    throw usageError(new Error('--resource is for --kind resource-server only'))
  }
  return resources
}

function readClientId(raw: string | undefined) {
  if (!raw) return
  if (!CLIENT_ID_PATTERN.test(raw)) {
    throw usageError(
      new Error(
        '--client-id takes 2 to 63 lowercase letters, digits, ".", "_" or "-"',
      ),
    )
  }
  return raw
}

function readRequest(values: Values): ClientRequest {
  if (values['exists-ok'] && values.replace) {
    throw exclusiveFlagsError(['--exists-ok', '--replace'])
  }
  const kind = resolveKind(values.kind)
  assertNoAppFlags(values, kind)
  const redirectUris = values['redirect-uri'] ?? []
  if (kind === 'app' && redirectUris.length === 0) {
    throw usageError(new Error('--kind app needs at least one --redirect-uri'))
  }
  return {
    kind,
    clientId: readClientId(values['client-id']),
    name: values.name,
    scopes: resolveScopes(values.scopes, kind),
    redirectUris,
    resources: readResources(values, kind),
    applicationType: resolveApplicationType(values['application-type']),
    confidential: values.public !== true,
    skipConsent: values['skip-consent'] === true,
    sessionHandoff: values['session-handoff'] === true,
    ...readMachineKeys(values, kind),
    existsOk: values['exists-ok'] === true,
    replace: values.replace === true,
    json: values.json === true,
  }
}

/** Resolved before the database is touched, so a bad value is a usage error. */
export function parseCreateArgs(argv: string[]) {
  return readRequest(parseValues(argv))
}

async function withPromptedClientId(request: ClientRequest) {
  if (request.clientId || !isInteractive()) return request
  const clientId = await promptText('Client id', generateClientId())
  return { ...request, clientId: readClientId(clientId) }
}

async function createClient(
  authPool: Pool,
  request: ClientRequest,
): Promise<CreateAppClientResult> {
  // Deferred: the writers reach `config.ts` through the configured OAuth resources.
  const {
    createAuthorizationCodeClient,
    createMachineClient,
    createResourceServerClient,
  } = await import('#lib/oauth-clients/create-client.js')
  const { clientId, name, scopes, redirectUris, replace } = request
  if (request.kind === 'resource-server') {
    return createResourceServerClient(authPool, {
      clientId,
      name,
      replace,
      ...(request.resources.length > 0
        ? { subjectResources: request.resources }
        : {}),
    })
  }
  const common = { clientId, name, scopes, redirectUris, replace }
  if (request.kind === 'app') {
    return createAuthorizationCodeClient(authPool, {
      ...common,
      applicationType: request.applicationType,
      confidential: request.confidential,
      skipConsent: request.skipConsent,
      sessionHandoff: request.sessionHandoff,
    })
  }
  return createMachineClient(authPool, {
    ...common,
    jwks: request.jwks,
    jwksUri: request.jwksUri,
  })
}

export async function run(argv: string[], cmd: string) {
  const request = await withPromptedClientId(parseCreateArgs(argv))

  await withAuthPool(async (authPool) => {
    const result = await createClient(authPool, request).catch(
      (error: unknown) => {
        throw isClientInputError(error) ? usageError(error) : error
      },
    )
    if (result.created || request.replace) {
      printClient(result, request)
      return
    }
    if (!request.existsOk) {
      throw new ConflictError(
        `OAuth client "${result.clientId}" already exists; pass --exists-ok to accept it, or change it with \`${siblingCommand(cmd, 'update')}\``,
      )
    }
    printExisting(result.clientId, request.json)
  })
}
