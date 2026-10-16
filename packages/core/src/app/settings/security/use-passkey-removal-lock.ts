'use client'

import { useListPasskeys } from '#app/auth/client.jsx'
import { usePublicLoginOptions } from '#app/auth/sso/use-public-login-options.js'
import {
  keepsSignInMethod,
  useLinkedAccounts,
} from '#app/auth/use-linked-accounts.js'

import { useSecondFactorLock } from './use-second-factor-lock.js'

/** Whether a passkey stays: the site requires a second factor, or removing it leaves no way to sign in. */
export function usePasskeyRemovalLock() {
  const { lastFactor } = useSecondFactorLock()
  const { passkeySignInEnabled, passwordSignInEnabled, providers } =
    usePublicLoginOptions()
  const { accounts } = useLinkedAccounts()
  const { data: passkeys } = useListPasskeys()
  const lastWayIn =
    accounts !== null &&
    !keepsSignInMethod(
      {
        accounts,
        providers,
        passwordSignIn: passwordSignInEnabled,
        passkeys: passkeySignInEnabled ? (passkeys?.length ?? 0) : 0,
      },
      { passkey: true },
    )
  return lastFactor || lastWayIn
}
