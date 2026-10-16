'use client'

import { useAuthClient } from '#app/auth/client.jsx'

import type { AccountRow } from './reauthenticate-client.js'
import type { PublicProvider } from './sso/use-public-login-options.js'

export type { AccountRow }

const CREDENTIAL_PROVIDER = 'credential'

export function hasCredentialAccount(accounts: readonly AccountRow[]) {
  return accounts.some((account) => account.providerId === CREDENTIAL_PROVIDER)
}

export function externalAccounts(accounts: readonly AccountRow[]) {
  return accounts.filter(
    (account) => account.providerId !== CREDENTIAL_PROVIDER,
  )
}

export interface SignInMethods {
  accounts: readonly AccountRow[]
  /** The enabled identity providers. */
  providers: readonly PublicProvider[]
  passwordSignIn: boolean
  /** Passkeys that sign in: none while passkey sign-in is off. */
  passkeys: number
}

/** The client copy of `keeps_sign_in_method`: whether the user can still sign in without the given account or one passkey. */
export function keepsSignInMethod(
  { accounts, providers, passwordSignIn, passkeys }: SignInMethods,
  removed: { accountId?: string; passkey?: boolean } = {},
) {
  const enabled = new Set(providers.map((provider) => provider.providerId))
  const rest = accounts.filter((account) => account.id !== removed.accountId)
  return (
    (passwordSignIn && hasCredentialAccount(rest)) ||
    externalAccounts(rest).some((account) => enabled.has(account.providerId)) ||
    passkeys - (removed.passkey ? 1 : 0) > 0
  )
}

/**
 * The signed-in user's accounts, from one shared atom: every caller reads the same
 * request, and linking or unlinking refetches it for all of them.
 */
export function useLinkedAccounts() {
  const authClient = useAuthClient()
  // oxlint-disable-next-line react/hooks -- authClient is a stable context instance
  const { data, error, isPending, refetch } = authClient.useListAccounts()
  const failed = Boolean(error)
  return {
    // Null is "not known yet": reporting a failed load as an empty list would
    // tell every caller the account has no password.
    accounts: failed || isPending ? null : (data ?? []),
    failed,
    ready: !isPending,
    reload: refetch,
  }
}
