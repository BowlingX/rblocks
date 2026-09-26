import {
  emit,
  emitJson,
  formatRows,
  parseCliArgs,
  status,
} from '@rblocks/cli-kit'

import { withAuthPool } from '../lib/db.js'
import { PROG } from '../lib/prog.js'

export const help = `Usage: ${PROG} oauth-client list [--json]

List the OAuth clients with their kind, state and scopes: machine clients,
app clients, and connectors that registered themselves. Secrets are never
printed.

Requires the full backend environment (database configuration).
`

export async function run(argv: string[]) {
  const { values } = parseCliArgs({
    args: argv,
    options: { json: { type: 'boolean' } },
  })
  const { listOauthClients } =
    await import('#lib/oauth-clients/list-clients.js')

  await withAuthPool(async (pool) => {
    const clients = await listOauthClients(pool)
    if (values.json) {
      emitJson(clients)
      return
    }
    if (clients.length === 0) {
      status('No OAuth clients are registered.')
      return
    }
    const rows = clients.map((client) => [
      client.clientId,
      client.name ?? client.clientId,
      client.kind,
      client.enabled ? 'enabled' : 'disabled',
      client.scopes.join(','),
    ])
    emit(formatRows(rows).join('\n'))
  })
}
