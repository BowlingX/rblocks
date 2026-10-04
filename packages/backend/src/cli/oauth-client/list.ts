import { listCommand } from '../lib/list-command.js'

export const { help, run } = listCommand({
  description: `List the OAuth clients with their kind, state and scopes: machine clients,
app clients, and connectors that registered themselves. Secrets are never
printed.`,
  empty: 'No OAuth clients are registered.',
  load: async () =>
    (await import('#lib/oauth-clients/list-clients.js')).listOauthClients,
  row: (client) => [
    client.clientId,
    client.name ?? client.clientId,
    client.kind,
    client.enabled ? 'enabled' : 'disabled',
    client.scopes.join(','),
  ],
})
