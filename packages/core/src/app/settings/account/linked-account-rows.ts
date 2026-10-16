import type { PublicProvider } from '#app/auth/sso/use-public-login-options.js'

import {
  type AccountRow,
  externalAccounts,
  keepsSignInMethod,
} from '#app/auth/use-linked-accounts.js'

import type { LinkedAccountRow } from './linked-accounts-list.js'

/** `providers` lists only enabled ones, so an account of a disabled provider is no way to sign in. */
export function linkedAccountRows(
  providers: readonly PublicProvider[],
  accounts: readonly AccountRow[],
  { passwordSignIn = true, passkeySignIn = false } = {},
): LinkedAccountRow[] {
  const methods = {
    accounts,
    providers,
    passwordSignIn,
    passkeys: passkeySignIn ? 1 : 0,
  }
  const external = externalAccounts(accounts)
  return providers.map((provider) => {
    const accountId =
      external.find((account) => account.providerId === provider.providerId)
        ?.id ?? null
    return {
      providerId: provider.providerId,
      displayName: provider.displayName,
      accountId,
      canDisconnect: keepsSignInMethod(methods, {
        accountId: accountId ?? undefined,
      }),
    }
  })
}
