'use client'

import { useCallback, useMemo, useState } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'

import type { PublicProvider } from '#app/auth/sso/use-public-login-options.js'
import type { AccountRow } from '#app/auth/use-linked-accounts.js'

import { toAuthError } from '#app/auth/auth-error-messages.js'
import { useAuthClient } from '#app/auth/client.jsx'
import { withFreshSession } from '#app/auth/reauth/with-fresh-session.js'
import { startProviderSignIn } from '#app/auth/sso/start-provider-sign-in.js'
import { SSO_LINKED } from '#auth-actions'
import { useActionToast } from '#errors/use-action-toast.js'
import { Alert } from '#ui/alert'
import { type ConfirmCopy, Dialog, useConfirmAction } from '#ui/dialog'
import { useToast } from '#ui/toast'

import { linkedAccountRows } from './linked-account-rows.js'
import {
  type LinkedAccountRow,
  LinkedAccountsList,
} from './linked-accounts-list.js'
import { messages } from './linked-accounts.lang.js'

const DISCONNECT_COPY: ConfirmCopy = {
  title: messages.confirmDisconnectTitle,
  description: messages.confirmDisconnectDescription,
  action: messages.disconnect,
}

const disconnectValues = (row: LinkedAccountRow) => ({
  provider: row.displayName,
})

export interface LinkedAccountsSectionProps {
  providers: readonly PublicProvider[]
  /** Off means a stored password is no way to sign in, so it does not keep a provider removable */
  passwordSignInEnabled: boolean
  /** A registered passkey the user can sign in with, which keeps a provider removable */
  passkeySignIn: boolean
  accounts: readonly AccountRow[] | null
  /** Failed to load the accounts */
  failed: boolean
}

function useLinkedAccountActions() {
  const intl = useIntl()
  const authClient = useAuthClient()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const connect = useCallback(
    (providerId: string) => {
      const start = async () => {
        setBusy(true)
        let redirecting = false
        try {
          redirecting = await startProviderSignIn(authClient, providerId, {
            successAction: SSO_LINKED,
          })
          if (!redirecting) {
            toast.add({
              title: intl.formatMessage(messages.connectFailed),
              type: 'error',
            })
          }
        } finally {
          setBusy(redirecting)
        }
      }
      void start()
    },
    [authClient, intl, toast],
  )
  const runDisconnect = useActionToast(messages.disconnectFailed)
  const disconnect = useCallback(
    async ({ accountId }: LinkedAccountRow) => {
      if (!accountId) return
      setBusy(true)
      try {
        await runDisconnect(async () => {
          const { error } = await withFreshSession(() =>
            authClient.unlinkAccount({ accountId }),
          )
          if (error) throw toAuthError(intl, error)
        }, intl.formatMessage(messages.disconnected))
      } finally {
        setBusy(false)
      }
    },
    [runDisconnect, authClient, intl],
  )
  const disconnectConfirm = useConfirmAction(
    DISCONNECT_COPY,
    disconnect,
    disconnectValues,
  )
  return { busy, connect, disconnectConfirm }
}

/** Connects and disconnects identity providers for the signed-in user. */
export function LinkedAccountsSection({
  providers,
  passwordSignInEnabled,
  passkeySignIn,
  accounts,
  failed,
}: LinkedAccountsSectionProps) {
  const rows = useMemo(
    () =>
      linkedAccountRows(providers, accounts ?? [], {
        passwordSignIn: passwordSignInEnabled,
        passkeySignIn,
      }),
    [providers, accounts, passwordSignInEnabled, passkeySignIn],
  )
  const { busy, connect, disconnectConfirm } = useLinkedAccountActions()

  if (failed) {
    return (
      <Alert variant="destructive">
        <FormattedMessage {...messages.loadFailed} />
      </Alert>
    )
  }
  if (!accounts) return null
  return (
    <>
      <LinkedAccountsList
        rows={rows}
        busy={busy}
        onConnect={connect}
        onDisconnect={disconnectConfirm.request}
      />
      <Dialog.Confirm {...disconnectConfirm.dialog} />
    </>
  )
}
