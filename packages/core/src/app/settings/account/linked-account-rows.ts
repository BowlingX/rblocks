import type { PublicProvider } from '#app/auth/sso/use-public-login-options.js'

import {
  type AccountRow,
  externalAccounts,
  hasCredentialAccount,
} from '#app/auth/use-linked-accounts.js'

import type { LinkedAccountRow } from './linked-accounts-list.js'

export function linkedAccountRows(
  providers: readonly PublicProvider[],
  accounts: readonly AccountRow[],
  passwordSignInEnabled = true,
): LinkedAccountRow[] {
  const hasPassword = passwordSignInEnabled && hasCredentialAccount(accounts)
  const external = externalAccounts(accounts)
  return providers.map((provider) => ({
    providerId: provider.providerId,
    displayName: provider.displayName,
    accountId:
      external.find((account) => account.providerId === provider.providerId)
        ?.id ?? null,
    canDisconnect: hasPassword || external.length > 1,
  }))
}
