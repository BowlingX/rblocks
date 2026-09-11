'use client'

import { useIntl } from 'react-intl'

import { useSession } from '#app/auth/client.jsx'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'

import { messages } from './security-reminder.lang.js'
import styles from './security-reminder.module.css'

interface SecurityReminderProps {
  /** Null while the passkey list is still loading */
  passkeyCount: number | null
  passkeySignInEnabled: boolean
  /** Whether an identity provider is connected, which owns multi-factor itself */
  hasProvider: boolean
  onGoToSecurity: () => void
}

/** Nudges an account whose only way in is a password towards a second factor. */
export function SecurityReminder({
  passkeyCount,
  passkeySignInEnabled,
  hasProvider,
  onGoToSecurity,
}: SecurityReminderProps) {
  const intl = useIntl()
  const { data: session } = useSession()
  if (passkeyCount === null || hasProvider) return null
  const hasSecondFactor =
    Boolean(session?.user.twoFactorEnabled) ||
    (passkeySignInEnabled && passkeyCount > 0)
  if (hasSecondFactor) return null
  return (
    <Alert variant="warning" layout="banner">
      <div className={styles['reminder']}>
        <span>{intl.formatMessage(messages.noSecondFactor)}</span>
        <Button variant="secondary" size="sm" onClick={onGoToSecurity}>
          {intl.formatMessage(messages.goToSecurity)}
        </Button>
      </div>
    </Alert>
  )
}
