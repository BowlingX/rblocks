'use client'

import { Suspense, lazy, useCallback, useState } from 'react'

import { useIntl } from 'react-intl'

import { Dialog } from '#ui/dialog'
import { framelessPanels } from '#ui/panel'

import { messages } from './reauth-dialog.lang.js'
import { ReauthLoadingStep } from './reauth-loading-step.js'
import { ReauthNotice } from './reauth-notice.js'
import { useReauthStore } from './reauth-store.js'

const ReauthMethods = lazy(() =>
  import('#app/auth/reauth/reauth-methods.jsx').then((m) => ({
    default: m.ReauthMethods,
  })),
)

/**
 * Identity prompt raised by `withFreshSession` when the server rejects an action
 * because the session is no longer fresh. Confirming replaces the session with a
 * fresh one and the original action is retried.
 */
export function ReauthDialog() {
  const intl = useIntl()
  const open = useReauthStore((state) => state.pending !== null)
  const request = useReauthStore((state) => state.request)
  const settle = useReauthStore((state) => state.settle)
  const [busy, setBusy] = useState(false)

  const handleSuccess = useCallback(() => settle(true), [settle])
  const cancel = useCallback(() => settle(false), [settle])
  // Escape and backdrop presses are ignored while a proof is running, so a popup
  // cannot be orphaned by accident; the dialog's own Cancel button still works.
  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!next && !busy) settle(false)
    },
    [busy, settle],
  )

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Window
        size="sm"
        aria-label={intl.formatMessage(messages.title)}
        className={framelessPanels}
      >
        <Suspense
          fallback={
            <>
              <ReauthNotice />
              <ReauthLoadingStep />
            </>
          }
        >
          <ReauthMethods
            key={request}
            onBusyChange={setBusy}
            onConfirmed={handleSuccess}
            onCancel={cancel}
          />
        </Suspense>
      </Dialog.Window>
    </Dialog.Root>
  )
}
