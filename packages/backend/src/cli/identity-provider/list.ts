import type { IdentityProvider } from '#lib/sso/identity-providers.js'

import { listCommand } from '../lib/list-command.js'

export const { help, run } = listCommand({
  description: `List the registered identity providers with their issuer and whether sign-in
through them is enabled. Client secrets are never printed.`,
  empty: 'No identity providers are registered.',
  load: async () =>
    (await import('#lib/sso/identity-providers.js')).listIdentityProviders,
  row: (provider: IdentityProvider) => [
    provider.providerId,
    provider.displayName,
    provider.issuer,
    provider.enabled ? 'enabled' : 'disabled',
  ],
})
