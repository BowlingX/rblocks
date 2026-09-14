import {
  emit,
  emitJson,
  formatRows,
  parseCliArgs,
  status,
} from '@rblocks/cli-kit'

import { withAuthPool } from '../lib/db.js'
import { PROG } from '../lib/prog.js'

export const help = `Usage: ${PROG} identity-provider list [--json]

List the registered identity providers with their issuer and whether sign-in
through them is enabled. Client secrets are never printed.

Requires the full backend environment (database configuration).
`

export async function run(argv: string[]) {
  const { values } = parseCliArgs({
    args: argv,
    options: { json: { type: 'boolean' } },
  })
  const { listIdentityProviders } =
    await import('#lib/sso/identity-providers.js')

  await withAuthPool(async (pool) => {
    const providers = await listIdentityProviders(pool)
    if (values.json) {
      emitJson(providers)
      return
    }
    if (providers.length === 0) {
      status('No identity providers are registered.')
      return
    }
    const rows = providers.map(
      (provider) =>
        [
          provider.providerId,
          `${provider.displayName}  ${provider.issuer}  ${provider.enabled ? 'enabled' : 'disabled'}`,
        ] as const,
    )
    emit(formatRows(rows).join('\n'))
  })
}
