import type { PublicProvider } from '#app/auth/sso/use-public-login-options.js'

import {
  type AccountRow,
  externalAccounts,
  hasCredentialAccount,
} from '#app/auth/use-linked-accounts.js'

import type { LinkedAccountRow } from './linked-accounts-list.js'

/** `providers` lists only enabled ones, so an account of a disabled provider is no way to sign in. */
export function linkedAccountRows(
  providers: readonly PublicProvider[],
  accounts: readonly AccountRow[],
  { passwordSignIn = true, passkeySignIn = false } = {},
): LinkedAccountRow[] {
  const enabled = new Set(providers.map((provider) => provider.providerId))
  const otherMethod =
    passkeySignIn || (passwordSignIn && hasCredentialAccount(accounts))
  const external = externalAccounts(accounts).filter((account) =>
    enabled.has(account.providerId),
  )
  return providers.map((provider) => ({
    providerId: provider.providerId,
    displayName: provider.displayName,
    accountId:
      external.find((account) => account.providerId === provider.providerId)
        ?.id ?? null,
    canDisconnect: otherMethod || external.length > 1,
  }))
}
