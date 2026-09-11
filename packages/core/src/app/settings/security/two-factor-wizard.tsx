'use client'

import { useCallback } from 'react'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { type MessageDescriptor, useIntl } from 'react-intl'

import { useAuthClient } from '#app/auth/client.jsx'
import { PasswordConfirmForm } from '#app/auth/password-confirm-form.jsx'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'
import { useOtpVerify } from '#ui/form/otp-field'
import { framelessPanels } from '#ui/panel'
import { Spinner } from '#ui/spinner'
import { useToast } from '#ui/toast'

import { DoneStep, ScanStep, VerifyStep } from './two-factor-steps.js'
import { messages } from './two-factor-wizard.lang.js'
import {
  type TotpSetupData,
  type TwoFactorStep,
  useTotpEnrollment,
} from './use-totp-enrollment.js'

const STEP_TITLES: Record<TwoFactorStep['id'], MessageDescriptor> = {
  loading: messages.enableTwoFactor,
  password: messages.enableTwoFactor,
  starting: messages.enableTwoFactor,
  scan: messages.scanTitle,
  verify: messages.verifyTitle,
  done: messages.doneTitle,
  error: messages.enableTwoFactor,
}

interface TwoFactorWizardProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Whether the account has a password; null while that is still loading */
  withPassword: boolean | null
  onEnabled?: () => void
}

export function TwoFactorWizard({
  open,
  onOpenChange,
  withPassword,
  onEnabled,
}: TwoFactorWizardProps) {
  const intl = useIntl()
  const authClient = useAuthClient()
  const toast = useToast()

  const { step, enrolled, retry, goToVerify, goToScan, finish } =
    useTotpEnrollment(open, withPassword)

  const verifyCode = useCallback(
    async (code: string) => {
      const { error } = await authClient.twoFactor.verifyTotp({ code })
      if (error) return intl.formatMessage(messages.codeInvalid)
      toast.add({
        title: intl.formatMessage(messages.twoFactorEnabled),
        type: 'success',
      })
      onEnabled?.()
      finish()
      return null
    },
    [authClient, finish, intl, onEnabled, toast],
  )
  const totp = useOtpVerify(verifyCode)
  const resetTotp = totp.reset

  useIsoLayoutEffect(() => {
    if (open) resetTotp()
  }, [open, resetTotp])

  const close = useCallback(() => onOpenChange(false), [onOpenChange])

  const enable = useCallback(
    async (password: string) => {
      const { data, error } = await authClient.twoFactor.enable({
        password,
        method: 'totp',
      })
      if (error) return { data: null, error }
      return data?.method === 'totp'
        ? { data, error: null }
        : {
            data: null,
            error: { message: intl.formatMessage(messages.enableFailed) },
          }
    },
    [authClient, intl],
  )

  const copyBackupCodes = useCallback(() => {
    if (step.id !== 'done') return
    const codes = step.backupCodes.join('\n')
    const run = async () => {
      try {
        await navigator.clipboard.writeText(codes)
        toast.add({ title: intl.formatMessage(messages.backupCodesCopied) })
      } catch {
        toast.add({
          title: intl.formatMessage(messages.copyFailed),
          type: 'error',
        })
      }
    }
    void run()
  }, [intl, step, toast])

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Window
        size="sm"
        aria-label={intl.formatMessage(STEP_TITLES[step.id])}
        className={framelessPanels}
      >
        {step.id !== 'password' && (
          <Dialog.Header title={intl.formatMessage(STEP_TITLES[step.id])} />
        )}
        {(step.id === 'loading' || step.id === 'starting') && (
          <Dialog.Body>
            <Spinner />
          </Dialog.Body>
        )}
        {step.id === 'error' && (
          <>
            <Dialog.Body>
              <Alert variant="destructive">
                {intl.formatMessage(messages.enableFailed)}
              </Alert>
            </Dialog.Body>
            <Dialog.Footer>
              <Button type="button" variant="ghost" size="sm" onClick={close}>
                {intl.formatMessage(messages.cancel)}
              </Button>
              <Button type="button" variant="primary" size="sm" onClick={retry}>
                {intl.formatMessage(messages.tryAgain)}
              </Button>
            </Dialog.Footer>
          </>
        )}
        {step.id === 'password' && (
          <PasswordConfirmForm<TotpSetupData>
            title={intl.formatMessage(messages.enableTwoFactor)}
            label={intl.formatMessage(messages.continueLabel)}
            submittingLabel={intl.formatMessage(messages.checking)}
            onCancel={close}
            action={enable}
            onSuccess={enrolled}
          />
        )}
        {step.id === 'scan' && (
          <ScanStep
            totpURI={step.totpURI}
            onNext={goToVerify}
            onCancel={close}
          />
        )}
        {step.id === 'verify' && (
          <VerifyStep
            verifying={totp.verifying}
            error={totp.error}
            attempt={totp.attempt}
            onComplete={totp.onComplete}
            onBack={goToScan}
            onCancel={close}
          />
        )}
        {step.id === 'done' && (
          <DoneStep
            backupCodes={step.backupCodes}
            onCopy={copyBackupCodes}
            onClose={close}
          />
        )}
      </Dialog.Window>
    </Dialog.Root>
  )
}
