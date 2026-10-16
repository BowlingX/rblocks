'use client'

import { useAuthClient } from '#app/auth/client.jsx'

import type { AccountRow } from './reauthenticate-client.js'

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

/** Whether the accounts sign in without a passkey: a password while password sign-in is on, or an account of an enabled provider. */
export function signsInWithoutPasskeys(
  accounts: readonly AccountRow[],
  enabledProviderIds: ReadonlySet<string>,
  passwordSignIn: boolean,
) {
  return (
    (passwordSignIn && hasCredentialAccount(accounts)) ||
    externalAccounts(accounts).some((account) =>
      enabledProviderIds.has(account.providerId),
    )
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
