'use client'

import { useCallback, useState } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'

import { useAuthClient, useSession } from '#app/auth/client.jsx'
import { PasswordConfirmForm } from '#app/auth/password-confirm-form.jsx'
import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'
import { framelessPanels } from '#ui/panel'
import { useToast } from '#ui/toast'

import styles from '../styles.module.css'
import { messages } from './two-factor-section.lang.js'
import { TwoFactorWizard } from './two-factor-wizard.js'

export function TwoFactorSection() {
  const intl = useIntl()
  const authClient = useAuthClient()
  const { data: session, refetch } = useSession()
  const toast = useToast()
  const [wizardOpen, setWizardOpen] = useState(false)
  const [disableOpen, setDisableOpen] = useState(false)

  const enabled = Boolean(session?.user.twoFactorEnabled)

  const handleEnabled = useCallback(() => refetch(), [refetch])

  const disable = useCallback(
    (password: string) => authClient.twoFactor.disable({ password }),
    [authClient],
  )

  const handleDisabled = useCallback(() => {
    setDisableOpen(false)
    refetch()
    toast.add({ title: intl.formatMessage(messages.twoFactorDisabled) })
  }, [intl, refetch, toast])

  const openDisable = useCallback(() => setDisableOpen(true), [])
  const closeDisable = useCallback(() => setDisableOpen(false), [])
  const openWizard = useCallback(() => setWizardOpen(true), [])

  return (
    <div className={styles['subsection']}>
      <h4 className={styles['subsectionTitle']}>
        <FormattedMessage defaultMessage="Two-factor authentication" />
      </h4>
      <p className={styles['emptyText']}>
        {enabled ? (
          <FormattedMessage defaultMessage="Two-factor authentication is enabled. Signing in with your password requires a code from your authenticator app." />
        ) : (
          <FormattedMessage defaultMessage="Add an extra layer of security by requiring a one-time code from an authenticator app when signing in with your password." />
        )}
      </p>
      <div>
        {enabled ? (
          <Button variant="danger" size="sm" onClick={openDisable}>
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
        onEnabled={handleEnabled}
      />
      <Dialog.Root open={disableOpen} onOpenChange={setDisableOpen}>
        <Dialog.Window
          size="sm"
          aria-label={intl.formatMessage(messages.disableTwoFactor)}
          className={framelessPanels}
        >
          <PasswordConfirmForm
            title={intl.formatMessage(messages.disableTwoFactor)}
            label={intl.formatMessage(messages.disable)}
            submittingLabel={intl.formatMessage(messages.disabling)}
            submitVariant="danger"
            onCancel={closeDisable}
            action={disable}
            onSuccess={handleDisabled}
          />
        </Dialog.Window>
      </Dialog.Root>
    </div>
  )
}
