import type { CreateOAuthClientResult } from '../lib/oauth-clients/create-client.js'

import {
  assertValidScopes,
  generateClientId,
} from '../lib/oauth-clients/create-client.js'
import { OAUTH_SCOPES } from '../lib/oauth-scopes.js'
import { isInteractive, promptText } from './lib/prompt.js'
import { parseCliArgs, PROG, usageError } from './lib/usage.js'

export const help = `Usage: ${PROG} create-oauth-client [options]

Create an OAuth client for the client_credentials grant (machine-to-machine).
The client secret is generated and printed exactly once; store it securely.
Fails if the client id already exists (secrets are never rotated implicitly).

Options:
  --client-id <id>      Client id (default: generated; prompted when interactive)
  --name <name>         Display name (default: client id)
  --scopes <scopes>     Comma-separated scopes (default: ${OAUTH_SCOPES.join(',')})
  --redirect-uri <uri>  Redirect URI, repeatable (default: none)
  --json                Print {"clientId","clientSecret"} as JSON on stdout

Status messages go to stderr; only the secret (or JSON) is written to stdout:
  SECRET=$(${PROG} create-oauth-client --client-id frontend)

Requires the full backend environment (database configuration).
`

export function resolveScopes(raw?: string): string[] {
  const scopes =
    raw === undefined
      ? OAUTH_SCOPES
      : raw
          .split(',')
          .map((scope) => scope.trim())
          .filter(Boolean)
  try {
    assertValidScopes(scopes)
  } catch (error) {
    throw usageError(error)
  }
  return scopes
}

function printClient(
  result: CreateOAuthClientResult,
  scopes: string[],
  json: boolean,
): void {
  process.stderr.write(
    `Created OAuth client ${result.clientId} with scopes ${scopes.join(', ')}\n`,
  )
  if (json) {
    process.stdout.write(
      `${JSON.stringify({ clientId: result.clientId, clientSecret: result.clientSecret })}\n`,
    )
    return
  }
  process.stderr.write('Client secret (shown once, store it now):\n')
  process.stdout.write(`${result.clientSecret}\n`)
}

export async function run(argv: string[]): Promise<void> {
  const { values } = parseCliArgs({
    args: argv,
    options: {
      'client-id': { type: 'string' },
      name: { type: 'string' },
      scopes: { type: 'string' },
      'redirect-uri': { type: 'string', multiple: true },
      json: { type: 'boolean' },
    },
  })

  const scopes = resolveScopes(values.scopes)

  let clientId = values['client-id']
  if (!clientId && isInteractive()) {
    clientId = await promptText('Client id', generateClientId())
  }

  const [{ authPool }, { createClientCredentialsClient }] = await Promise.all([
    import('#pg/pool.js'),
    import('#lib/oauth-clients/create-client.js'),
  ])

  try {
    const result = await createClientCredentialsClient(authPool, {
      clientId: clientId || undefined,
      name: values.name,
      scopes,
      redirectUris: values['redirect-uri'],
    })
    if (!result.created) {
      throw new Error(
        `OAuth client "${result.clientId}" already exists; choose a different --client-id`,
      )
    }
    printClient(result, scopes, values.json === true)
  } finally {
    await authPool.end()
  }
}
