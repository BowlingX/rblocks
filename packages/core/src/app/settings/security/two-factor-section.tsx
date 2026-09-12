'use client'

import { useCallback, useState } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'

import { useSession } from '#app/auth/client.jsx'
import {
  hasCredentialAccount,
  useLinkedAccounts,
} from '#app/auth/use-linked-accounts.js'
import { Button } from '#ui/button'
import { Text } from '#ui/text'
import { useToast } from '#ui/toast'

import layout from '../settings-layout.module.css'
import { TwoFactorDisableDialog } from './two-factor-disable-dialog.js'
import { messages } from './two-factor-section.lang.js'
import { TwoFactorWizard } from './two-factor-wizard.js'
import { useSecondFactorLock } from './use-second-factor-lock.js'

/** Closes the dialog and reports the outcome of switching the factor off. */
function useDisableOutcome(refetch: () => void, close: (open: false) => void) {
  const intl = useIntl()
  const toast = useToast()

  const onDisabled = useCallback(() => {
    close(false)
    refetch()
    toast.add({ title: intl.formatMessage(messages.twoFactorDisabled) })
  }, [close, intl, refetch, toast])

  const onFailed = useCallback(() => {
    close(false)
    toast.add({
      title: intl.formatMessage(messages.disableFailed),
      type: 'error',
    })
  }, [close, intl, toast])

  return { onDisabled, onFailed }
}

export function TwoFactorSection() {
  const { data: session, refetch } = useSession()
  const [wizardOpen, setWizardOpen] = useState(false)
  const [disableOpen, setDisableOpen] = useState(false)
  const { accounts } = useLinkedAccounts()
  const { lastFactor } = useSecondFactorLock()

  const enabled = Boolean(session?.user.twoFactorEnabled)
  const withPassword = accounts === null ? null : hasCredentialAccount(accounts)

  const handleEnabled = useCallback(() => refetch(), [refetch])
  const { onDisabled, onFailed } = useDisableOutcome(refetch, setDisableOpen)
  const openDisable = useCallback(() => setDisableOpen(true), [])
  const openWizard = useCallback(() => setWizardOpen(true), [])

  return (
    <div className={layout['subsection']}>
      <Text variant="heading3" className={layout['subsectionTitle']}>
        <FormattedMessage defaultMessage="Two-factor authentication" />
      </Text>
      <Text variant="secondary" size="sm" render={<p />}>
        {enabled ? (
          <FormattedMessage defaultMessage="Two-factor authentication is enabled. Signing in with your password requires a code from your authenticator app." />
        ) : (
          <FormattedMessage defaultMessage="Add an extra layer of security by requiring a one-time code from an authenticator app when signing in with your password." />
        )}
      </Text>
      <div>
        {enabled ? (
          <Button
            variant="danger"
            size="sm"
            disabled={withPassword === null || lastFactor}
            onClick={openDisable}
          >
            <FormattedMessage defaultMessage="Disable" />
          </Button>
        ) : (
          <Button variant="primary" size="sm" onClick={openWizard}>
            <FormattedMessage defaultMessage="Enable" />
          </Button>
        )}
      </div>
      <TwoFactorWizard
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        withPassword={withPassword}
        onEnabled={handleEnabled}
      />
      <TwoFactorDisableDialog
        open={disableOpen}
        onOpenChange={setDisableOpen}
        withPassword={withPassword}
        onDisabled={onDisabled}
        onFailed={onFailed}
      />
    </div>
  )
}
