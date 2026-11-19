import {
  definedOnly,
  missingFlagsError,
  parseCliArgs,
  parseSwitch,
  splitList,
  status,
  usageError,
} from '@rblocks/cli-kit'
import * as z from 'zod'

import { isClientInputError } from '#lib/oauth-clients/errors.js'
import { clientUpdateSchema } from '#lib/oauth-clients/schema.js'

import { withAuthPool } from '../lib/db.js'
import { KEY_FLAG_OPTIONS, readKeyFlags } from './key-flags.js'

export const help = (cmd: string) => `Usage: ${cmd} --client-id <id> [options]

Change an existing OAuth client. Only the values you name change; the secret,
the client id and the kind stay as they are.

Options:
  --client-id <id>            Client to change (required)
  --name <name>               Display name
  --scopes <scopes>           Comma-separated scopes, replacing the current ones
  --redirect-uri <uri>        App clients: redirect URI, repeatable; replaces the current ones
  --skip-consent <on|off>     App clients: skip the consent screen
  --session-handoff <on|off>  Native app clients: let the app trade its access token for a session in its web views
  --jwks-file <path>          Private key JWT clients: replace the public keys (keep the old key in the set while clients switch)
  --jwks-uri <url>            Private key JWT clients: fetch the public keys from this https URL instead

Examples:
  ${cmd} --client-id importer --name "Nightly importer"
  ${cmd} --client-id importer --scopes content:read,asset:read

Requires the full backend environment (database configuration).
`

const UPDATE_OPTIONS = {
  'client-id': { type: 'string' },
  name: { type: 'string' },
  scopes: { type: 'string' },
  'redirect-uri': { type: 'string', multiple: true },
  'skip-consent': { type: 'string' },
  'session-handoff': { type: 'string' },
  ...KEY_FLAG_OPTIONS,
} as const

const CHANGE_FLAGS = Object.keys(UPDATE_OPTIONS)
  .filter((flag) => flag !== 'client-id')
  .map((flag) => `--${flag}`)

/** Resolved before the database is touched, so a bad value is a usage error. */
export function parseUpdateArgs(argv: string[]) {
  const { values } = parseCliArgs({ args: argv, options: UPDATE_OPTIONS })
  const clientId = values['client-id']
  if (!clientId) throw missingFlagsError(['--client-id'])
  const changes = definedOnly({
    name: values.name,
    scopes: values.scopes === undefined ? undefined : splitList(values.scopes),
    redirectUris: values['redirect-uri'],
    skipConsent: parseSwitch('skip-consent', values['skip-consent']),
    sessionHandoff: parseSwitch('session-handoff', values['session-handoff']),
    ...readKeyFlags(values),
  })
  if (Object.keys(changes).length === 0) {
    throw usageError(new Error(`Name a change: ${CHANGE_FLAGS.join(', ')}`))
  }
  const parsed = clientUpdateSchema.safeParse(changes)
  if (!parsed.success) {
    throw usageError(new Error(z.prettifyError(parsed.error)))
  }
  return { clientId, update: parsed.data }
}

export async function run(argv: string[]) {
  const { clientId, update } = parseUpdateArgs(argv)
  const { updateOauthClient } =
    await import('#lib/oauth-clients/update-client.js')

  await withAuthPool(async (pool) => {
    const updated = await updateOauthClient(pool, clientId, update).catch(
      (error: unknown) => {
        throw isClientInputError(error) ? usageError(error) : error
      },
    )
    if (!updated) throw new Error(`No OAuth client with id "${clientId}"`)
    status(`Updated OAuth client ${clientId}`)
  })
}
