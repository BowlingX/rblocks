'use client'

import { useCallback, useMemo } from 'react'

import { useAuthClient } from '#app/auth/client.jsx'
import { usePublicLoginOptions } from '#app/auth/sso/use-public-login-options.js'
import { useLinkedAccounts } from '#app/auth/use-linked-accounts.js'

import {
  type ReauthMethod,
  availableReauthMethods,
} from './available-reauth-methods.js'

export type ReauthMethodsState =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'ready'; methods: readonly ReauthMethod[] }

/** Call only from inside the open dialog; mounting it starts the account and passkey requests. */
export function useReauthMethods() {
  const authClient = useAuthClient()
  const { ready, passwordSignInEnabled, passkeySignInEnabled, providers } =
    usePublicLoginOptions()
  const { accounts, failed, reload: reloadAccounts } = useLinkedAccounts()
  const {
    data: passkeys,
    error: passkeyError,
    isPending: passkeysPending,
    refetch: reloadPasskeys,
  } = authClient.useListPasskeys()

  const reload = useCallback(async () => {
    await Promise.all([reloadAccounts(), reloadPasskeys()])
  }, [reloadAccounts, reloadPasskeys])

  const state = useMemo((): ReauthMethodsState => {
    if (failed || (passkeyError && passkeySignInEnabled)) {
      return { status: 'failed' }
    }
    if (!ready || accounts === null || passkeysPending) {
      return { status: 'loading' }
    }
    return {
      status: 'ready',
      methods: availableReauthMethods({
        passwordSignInEnabled,
        passkeySignInEnabled,
        providers,
        accounts,
        passkeyCount: passkeys?.length ?? 0,
      }),
    }
  }, [
    accounts,
    failed,
    passkeyError,
    passkeys,
    passkeysPending,
    passkeySignInEnabled,
    passwordSignInEnabled,
    providers,
    ready,
  ])

  return { state, reload }
}
