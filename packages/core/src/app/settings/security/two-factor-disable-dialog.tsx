'use client'

import { useCallback } from 'react'

import { useIntl } from 'react-intl'

import { useAuthClient } from '#app/auth/client.jsx'
import { PasswordConfirmForm } from '#app/auth/password-confirm-form.jsx'
import { withFreshSession } from '#app/auth/reauth/with-fresh-session.js'
import { Dialog } from '#ui/dialog'
import { framelessPanels } from '#ui/panel'

import { messages } from './two-factor-section.lang.js'

interface TwoFactorDisableDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The account has a password, so better-auth asks for it instead of a fresh session; null while loading */
  withPassword: boolean | null
  onDisabled: () => void
  onFailed: () => void
}

/** Confirms switching two-factor authentication off, by password or by a fresh session. */
export function TwoFactorDisableDialog({
  open,
  onOpenChange,
  withPassword,
  onDisabled,
  onFailed,
}: TwoFactorDisableDialogProps) {
  const intl = useIntl()
  const authClient = useAuthClient()

  const close = useCallback(() => onOpenChange(false), [onOpenChange])

  const disableWithPassword = useCallback(
    (password: string) => authClient.twoFactor.disable({ password }),
    [authClient],
  )

  const confirmDisable = useCallback(async () => {
    const { error } = await withFreshSession(() =>
      authClient.twoFactor.disable({}),
    )
    if (error) {
      onFailed()
      return
    }
    onDisabled()
  }, [authClient, onDisabled, onFailed])

  if (withPassword === null) return null

  if (!withPassword) {
    return (
      <Dialog.Confirm
        open={open}
        onOpenChange={onOpenChange}
        title={intl.formatMessage(messages.disableTwoFactor)}
        description={intl.formatMessage(messages.disableDescription)}
        confirmLabel={intl.formatMessage(messages.disable)}
        variant="destructive"
        onConfirm={confirmDisable}
      />
    )
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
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
          onCancel={close}
          action={disableWithPassword}
          onSuccess={onDisabled}
        />
      </Dialog.Window>
    </Dialog.Root>
  )
}
