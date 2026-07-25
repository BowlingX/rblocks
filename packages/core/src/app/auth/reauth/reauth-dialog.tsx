'use client'

import { Suspense, lazy, useCallback } from 'react'

import { useIntl } from 'react-intl'

import { Dialog } from '#ui/dialog'
import { framelessPanels } from '#ui/panel'
import { Spinner } from '#ui/spinner'

import { useAuthClient } from '../client.js'
import { messages } from './reauth-dialog.lang.js'
import { useReauthStore } from './reauth-store.js'

const PasswordConfirmForm = lazy(() =>
  import('#app/auth/password-confirm-form.jsx').then((m) => ({
    default: m.PasswordConfirmForm,
  })),
)

/**
 * Password prompt raised by `withFreshSession` when the server rejects an
 * action because the session is no longer fresh. Confirming replaces the
 * session with a fresh one and the original action is retried.
 */
export function ReauthDialog() {
  const intl = useIntl()
  const authClient = useAuthClient()
  const open = useReauthStore((state) => state.pending !== null)
  const settle = useReauthStore((state) => state.settle)

  const confirm = useCallback(
    (password: string) => authClient.reauthenticate({ password }),
    [authClient],
  )
  const handleSuccess = useCallback(() => settle(true), [settle])
  const cancel = useCallback(() => settle(false), [settle])
  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!next) settle(false)
    },
    [settle],
  )

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Window
        size="sm"
        aria-label={intl.formatMessage(messages.title)}
        className={framelessPanels}
      >
        <Suspense fallback={<Spinner />}>
          <PasswordConfirmForm
            title={intl.formatMessage(messages.title)}
            notice={intl.formatMessage(messages.notice)}
            label={intl.formatMessage(messages.confirm)}
            submittingLabel={intl.formatMessage(messages.confirming)}
            onCancel={cancel}
            action={confirm}
            onSuccess={handleSuccess}
          />
        </Suspense>
      </Dialog.Window>
    </Dialog.Root>
  )
}
