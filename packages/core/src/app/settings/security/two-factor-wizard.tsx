'use client'

import { useCallback, useState } from 'react'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { type MessageDescriptor, useIntl } from 'react-intl'

import { useAuthClient } from '#app/auth/client.jsx'
import { PasswordConfirmForm } from '#app/auth/password-confirm-form.jsx'
import { Dialog } from '#ui/dialog'
import { useOtpVerify } from '#ui/form/otp-field'
import { framelessPanels } from '#ui/panel'
import { useToast } from '#ui/toast'

import { DoneStep, ScanStep, VerifyStep } from './two-factor-steps.js'
import { messages } from './two-factor-wizard.lang.js'

interface TotpSetupData {
  totpURI: string
  backupCodes: string[]
}

type TwoFactorStep =
  | { id: 'password' }
  | ({ id: 'scan' } & TotpSetupData)
  | ({ id: 'verify' } & TotpSetupData)
  | { id: 'done'; backupCodes: string[] }

const STEP_TITLES: Record<TwoFactorStep['id'], MessageDescriptor> = {
  password: messages.enableTwoFactor,
  scan: messages.scanTitle,
  verify: messages.verifyTitle,
  done: messages.doneTitle,
}

interface TwoFactorWizardProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onEnabled?: () => void
}

export function TwoFactorWizard({
  open,
  onOpenChange,
  onEnabled,
}: TwoFactorWizardProps) {
  const intl = useIntl()
  const authClient = useAuthClient()
  const toast = useToast()
  const [step, setStep] = useState<TwoFactorStep>({ id: 'password' })

  const verifyCode = useCallback(
    async (code: string) => {
      const { error } = await authClient.twoFactor.verifyTotp({ code })
      if (error) return intl.formatMessage(messages.codeInvalid)
      toast.add({
        title: intl.formatMessage(messages.twoFactorEnabled),
        type: 'success',
      })
      onEnabled?.()
      setStep((current) =>
        current.id === 'verify'
          ? { id: 'done', backupCodes: current.backupCodes }
          : current,
      )
      return null
    },
    [authClient, intl, onEnabled, toast],
  )
  const totp = useOtpVerify(verifyCode)
  const resetTotp = totp.reset

  useIsoLayoutEffect(() => {
    if (!open) return
    setStep({ id: 'password' })
    resetTotp()
  }, [open, resetTotp])

  const close = useCallback(() => {
    onOpenChange(false)
  }, [onOpenChange])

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

  const handleEnabled = useCallback((data: TotpSetupData) => {
    setStep({ id: 'scan', ...data })
  }, [])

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

  const goToVerify = useCallback(() => {
    setStep((current) =>
      current.id === 'scan' ? { ...current, id: 'verify' } : current,
    )
  }, [])

  const goToScan = useCallback(() => {
    setStep((current) =>
      current.id === 'verify' ? { ...current, id: 'scan' } : current,
    )
  }, [])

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
        {step.id === 'password' && (
          <PasswordConfirmForm<TotpSetupData>
            title={intl.formatMessage(messages.enableTwoFactor)}
            label={intl.formatMessage(messages.continueLabel)}
            submittingLabel={intl.formatMessage(messages.checking)}
            onCancel={close}
            action={enable}
            onSuccess={handleEnabled}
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
