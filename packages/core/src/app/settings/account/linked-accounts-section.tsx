'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { useIntl } from 'react-intl'

import type { PublicProvider } from '#app/auth/sso/use-public-login-options.js'

import { useAuthClient } from '#app/auth/client.jsx'
import { withFreshSession } from '#app/auth/reauth/with-fresh-session.js'
import { startProviderSignIn } from '#app/auth/sso/start-provider-sign-in.js'
import { SSO_LINKED } from '#auth-actions'
import { Alert } from '#ui/alert'
import { useToast } from '#ui/toast'

import type { LinkedAccountRow } from './linked-accounts-list.js'

import { LinkedAccountsList } from './linked-accounts-list.js'
import { messages } from './linked-accounts.lang.js'

interface AccountRow {
  id: string
  providerId: string
}

const CREDENTIAL_PROVIDER = 'credential'

export function linkedAccountRows(
  providers: readonly PublicProvider[],
  accounts: readonly AccountRow[],
  passwordSignInEnabled = true,
): LinkedAccountRow[] {
  const hasPassword =
    passwordSignInEnabled &&
    accounts.some((account) => account.providerId === CREDENTIAL_PROVIDER)
  const external = accounts.filter(
    (account) => account.providerId !== CREDENTIAL_PROVIDER,
  )
  return providers.map((provider) => ({
    providerId: provider.providerId,
    displayName: provider.displayName,
    accountId:
      external.find((account) => account.providerId === provider.providerId)
        ?.id ?? null,
    canDisconnect: hasPassword || external.length > 1,
  }))
}

function useLinkedAccounts() {
  const authClient = useAuthClient()
  const [accounts, setAccounts] = useState<AccountRow[] | null>(null)
  const [failed, setFailed] = useState(false)
  const load = useCallback(async () => {
    const { data, error } = await authClient.listAccounts()
    setFailed(Boolean(error))
    setAccounts(data ?? [])
  }, [authClient])
  useEffect(() => {
    void load()
  }, [load])
  return { accounts, failed, reload: load }
}

export interface LinkedAccountsSectionProps {
  providers: readonly PublicProvider[]
  /** Off means a stored password is no way to sign in, so it does not keep a provider removable */
  passwordSignInEnabled: boolean
}

/** Connects and disconnects identity providers for the signed-in user. */
export function LinkedAccountsSection({
  providers,
  passwordSignInEnabled,
}: LinkedAccountsSectionProps) {
  const intl = useIntl()
  const authClient = useAuthClient()
  const toast = useToast()
  const { accounts, failed, reload } = useLinkedAccounts()
  const [busy, setBusy] = useState(false)
  const rows = useMemo(
    () => linkedAccountRows(providers, accounts ?? [], passwordSignInEnabled),
    [providers, accounts, passwordSignInEnabled],
  )

  const connect = useCallback(
    (providerId: string) => {
      const start = async () => {
        setBusy(true)
        const started = await startProviderSignIn(
          authClient,
          providerId,
          SSO_LINKED,
        )
        if (!started) {
          setBusy(false)
          toast.add({
            title: intl.formatMessage(messages.connectFailed),
            type: 'error',
          })
        }
      }
      void start()
    },
    [authClient, intl, toast],
  )

  const disconnect = useCallback(
    (accountId: string) => {
      const run = async () => {
        setBusy(true)
        const result = await withFreshSession(() =>
          authClient.unlinkAccount({ accountId }),
        )
        setBusy(false)
        if (result.error) {
          toast.add({
            title: intl.formatMessage(messages.disconnectFailed),
            type: 'error',
          })
          return
        }
        toast.add({
          title: intl.formatMessage(messages.disconnected),
          type: 'success',
        })
        await reload()
      }
      void run()
    },
    [authClient, intl, reload, toast],
  )

  if (failed) {
    return (
      <Alert variant="destructive">
        {intl.formatMessage(messages.loadFailed)}
      </Alert>
    )
  }
  if (!accounts) return null
  return (
    <LinkedAccountsList
      rows={rows}
      busy={busy}
      onConnect={connect}
      onDisconnect={disconnect}
    />
  )
}
