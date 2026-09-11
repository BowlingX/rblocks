import type { PublicProvider } from '#app/auth/sso/use-public-login-options.js'
import type { AccountRow } from '#app/auth/use-linked-accounts.js'

import {
  externalAccounts,
  hasCredentialAccount,
} from '#app/auth/use-linked-accounts.js'

export type ReauthMethod =
  | { kind: 'password' }
  | { kind: 'passkey' }
  | { kind: 'provider'; providerId: string; displayName: string }

export interface ReauthMethodsInput {
  passwordSignInEnabled: boolean
  passkeySignInEnabled: boolean
  providers: readonly PublicProvider[]
  accounts: readonly AccountRow[]
  passkeyCount: number
}

export function reauthMethodKey(method: ReauthMethod) {
  return method.kind === 'provider'
    ? `provider:${method.providerId}`
    : method.kind
}

/**
 * Every proof the signed-in user can actually produce. Providers are narrowed to
 * the ones already linked: an unlinked provider would match on verified email and
 * silently link a new identity in the middle of a security prompt.
 */
export function availableReauthMethods({
  passwordSignInEnabled,
  passkeySignInEnabled,
  providers,
  accounts,
  passkeyCount,
}: ReauthMethodsInput): ReauthMethod[] {
  const linked = new Set(
    externalAccounts(accounts).map((account) => account.providerId),
  )
  const methods: ReauthMethod[] = []
  if (passwordSignInEnabled && hasCredentialAccount(accounts)) {
    methods.push({ kind: 'password' })
  }
  if (passkeySignInEnabled && passkeyCount > 0) {
    methods.push({ kind: 'passkey' })
  }
  for (const provider of providers) {
    if (!linked.has(provider.providerId)) continue
    methods.push({
      kind: 'provider',
      providerId: provider.providerId,
      displayName: provider.displayName,
    })
  }
  return methods
}
