import {
  ConflictError,
  emit,
  emitJson,
  status,
  usageError,
} from '@rblocks/cli-kit'

import type {
  IdentityProvider,
  ProviderRow,
} from '#lib/sso/identity-providers.js'

import { withAuthPool } from '../lib/db.js'
import { type ProviderFlags, parseProviderArgs, providerSpec } from './flags.js'

type WriteMode = 'create' | 'update'

function conflictError(providerId: string) {
  return new ConflictError(
    `Identity provider "${providerId}" already exists; pass --replace to update it`,
  )
}

function assertTarget(
  mode: WriteMode,
  flags: ProviderFlags,
  row: ProviderRow | null,
) {
  if (mode === 'create' && row && !flags.replace) {
    throw conflictError(flags.providerId)
  }
  if (mode === 'update' && !row) {
    throw new Error(`No identity provider with id "${flags.providerId}"`)
  }
}

function report(
  provider: IdentityProvider,
  callbackUrl: string,
  json: boolean,
) {
  if (!provider.hasClientSecret) {
    status(
      'No client secret is stored: the provider must accept this client with PKCE alone.',
    )
  }
  if (json) {
    emitJson({ ...provider, callbackUrl })
    return
  }
  status('Callback URL to register at the provider:')
  emit(callbackUrl)
}

/** Both writers share one path: create refuses an existing id, update requires one. */
export async function runWrite(argv: string[], mode: WriteMode) {
  const flags = parseProviderArgs(argv)
  if (mode === 'update' && flags.replace) {
    throw usageError(new Error('--replace belongs to identity-provider create'))
  }
  // Deferred: reading the discovery document reaches `config.ts` through TRUSTED_ORIGINS.
  const [
    { readProviderRow, toProvider, upsertIdentityProvider },
    { providerCallbackUrl },
  ] = await Promise.all([
    import('#lib/sso/identity-providers.js'),
    import('#lib/sso/oidc-config.js'),
  ])

  await withAuthPool(async (pool) => {
    const row = await readProviderRow(pool, flags.providerId)
    assertTarget(mode, flags, row)
    const spec = providerSpec(flags, row && toProvider(row))
    const { provider, created } = await upsertIdentityProvider(
      pool,
      spec,
      row,
      {
        replace: mode === 'update' || flags.replace,
      },
    )
    if (!provider) throw conflictError(flags.providerId)
    status(
      `${created ? 'Registered' : 'Updated'} identity provider ${spec.providerId} (${spec.issuer})`,
    )
    report(provider, providerCallbackUrl(spec.providerId), flags.json)
  })
}
