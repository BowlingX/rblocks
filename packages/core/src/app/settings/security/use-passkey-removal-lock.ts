'use client'

import { useMemo } from 'react'

import { useListPasskeys } from '#app/auth/client.jsx'
import { usePublicLoginOptions } from '#app/auth/sso/use-public-login-options.js'
import {
  signsInWithoutPasskeys,
  useLinkedAccounts,
} from '#app/auth/use-linked-accounts.js'

import { useSecondFactorLock } from './use-second-factor-lock.js'

/** Whether the last passkey stays: the site requires a second factor, or nothing else signs the account in. */
export function usePasskeyRemovalLock() {
  const { lastFactor } = useSecondFactorLock()
  const { passkeySignInEnabled, passwordSignInEnabled, providers } =
    usePublicLoginOptions()
  const { accounts } = useLinkedAccounts()
  const { data: passkeys } = useListPasskeys()
  const enabled = useMemo(
    () => new Set(providers.map((provider) => provider.providerId)),
    [providers],
  )
  const lastWayIn =
    passkeySignInEnabled &&
    (passkeys?.length ?? 0) <= 1 &&
    accounts !== null &&
    !signsInWithoutPasskeys(accounts, enabled, passwordSignInEnabled)
  return lastFactor || lastWayIn
}
