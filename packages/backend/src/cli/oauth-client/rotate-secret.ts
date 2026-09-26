import {
  emit,
  emitJson,
  missingFlagsError,
  parseCliArgs,
  status,
} from '@rblocks/cli-kit'

import { withAuthPool } from '../lib/db.js'
import { PROG } from '../lib/prog.js'

export const help = `Usage: ${PROG} oauth-client rotate-secret --client-id <id> [--json]

Issue a new secret for a machine or confidential app client. The old secret
stops working at once, and the new one is printed exactly once.
Public clients authenticate with PKCE alone and private key JWT clients with
their keys, so neither has a secret to rotate.

Options:
  --client-id <id>  Client id to rotate the secret of
  --json            Print {"clientId","clientSecret"} as JSON on stdout

Status messages go to stderr; only the secret (or JSON) is written to stdout:
  SECRET=$(${PROG} oauth-client rotate-secret --client-id frontend)

Requires the full backend environment (database configuration).
`

export async function run(argv: string[]) {
  const { values } = parseCliArgs({
    args: argv,
    options: { 'client-id': { type: 'string' }, json: { type: 'boolean' } },
  })
  const clientId = values['client-id']
  if (!clientId) throw missingFlagsError(['--client-id'])
  const { rotateClientSecret } =
    await import('#lib/oauth-clients/rotate-secret.js')

  await withAuthPool(async (authPool) => {
    const rotation = await rotateClientSecret(authPool, clientId)
    if (rotation.status === 'not_found') {
      throw new Error(`No OAuth client with id "${clientId}"`)
    }
    if (rotation.status === 'no_secret') {
      throw new Error(`OAuth client "${clientId}" has no secret to rotate`)
    }
    status(`Rotated the secret of OAuth client ${clientId}`)
    if (values.json) {
      emitJson({ clientId, clientSecret: rotation.clientSecret })
      return
    }
    status('Client secret (shown once, store it now):')
    emit(rotation.clientSecret)
  })
}
