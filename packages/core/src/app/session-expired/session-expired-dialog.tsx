'use client'

import { FormattedMessage, useIntl } from 'react-intl'

import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'

import { messages } from './session-expired-dialog.lang.js'

interface SessionExpiredDialogProps {
  /** Whether the blocking dialog is shown; it cannot be dismissed */
  open: boolean
  /** Reloads the application */
  onReload: () => void
}

/**
 * Blocking notice shown when the server session was revoked underneath the
 * running app (e.g. a password reset signed out all devices). The app state is
 * not recoverable — the only offered action is reloading the application.
 */
export function SessionExpiredDialog({
  open,
  onReload,
}: SessionExpiredDialogProps) {
  const intl = useIntl()
  return (
    <Dialog.Root open={open} disablePointerDismissal>
      <Dialog.Window size="sm">
        <Dialog.Header
          title={intl.formatMessage(messages.sessionExpiredTitle)}
        />
        <Dialog.Body>
          <Alert variant="warning">
            <FormattedMessage defaultMessage="Your session has expired or was signed out on the server. Please reload the application and sign in again." />
          </Alert>
        </Dialog.Body>
        <Dialog.Footer>
          <Button variant="primary" onClick={onReload}>
            <FormattedMessage defaultMessage="Reload application" />
          </Button>
        </Dialog.Footer>
      </Dialog.Window>
    </Dialog.Root>
  )
}
