'use client'

import { useCallback } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import { useAuthClient } from '#app/auth/client.jsx'
import { PasswordConfirmForm } from '#app/auth/password-confirm-form.jsx'
import { Dialog } from '#ui/dialog'
import { useOtpVerify } from '#ui/form/otp-field'
import { framelessPanels } from '#ui/panel'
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

function PasswordStep({
  onEnrolled,
  onCancel,
}: {
  onEnrolled: (data: TotpSetupData) => void
  onCancel: () => void
}) {
  const intl = useIntl()
  const authClient = useAuthClient()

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

  return (
    <PasswordConfirmForm<TotpSetupData>
      title={intl.formatMessage(messages.enableTwoFactor)}
      label={intl.formatMessage(messages.continueLabel)}
      submittingLabel={intl.formatMessage(messages.checking)}
      onCancel={onCancel}
      action={enable}
      onSuccess={onEnrolled}
    />
  )
}

function TotpVerifyStep({
  onVerified,
  onBack,
  onCancel,
}: {
  onVerified: () => void
  onBack: () => void
  onCancel: () => void
}) {
  const intl = useIntl()
  const authClient = useAuthClient()

  const verifyCode = useCallback(
    async (code: string) => {
      const { error } = await authClient.twoFactor.verifyTotp({ code })
      if (error) return intl.formatMessage(messages.codeInvalid)
      onVerified()
      return null
    },
    [authClient, intl, onVerified],
  )
  const totp = useOtpVerify(verifyCode)

  return (
    <VerifyStep
      verifying={totp.verifying}
      error={totp.error}
      attempt={totp.attempt}
      onComplete={totp.onComplete}
      onBack={onBack}
      onCancel={onCancel}
    />
  )
}

type Enrollment = Omit<ReturnType<typeof useTotpEnrollment>, 'step' | 'finish'>

function TwoFactorStepContent({
  step,
  enrollment,
  onVerified,
  onClose,
}: {
  step: TwoFactorStep
  enrollment: Enrollment
  onVerified: () => void
  onClose: () => void
}) {
  const intl = useIntl()
  switch (step.id) {
    case 'loading':
    case 'starting':
      return (
        <Dialog.Body>
          <Dialog.Loading />
        </Dialog.Body>
      )
    case 'error':
      return (
        <Dialog.StepFailure onRetry={enrollment.retry} onCancel={onClose}>
          {intl.formatMessage(messages.enableFailed)}
        </Dialog.StepFailure>
      )
    case 'password':
      return (
        <PasswordStep onEnrolled={enrollment.enrolled} onCancel={onClose} />
      )
    case 'scan':
      return (
        <ScanStep
          totpURI={step.totpURI}
          onNext={enrollment.goToVerify}
          onCancel={onClose}
        />
      )
    case 'verify':
      return (
        <TotpVerifyStep
          onVerified={onVerified}
          onBack={enrollment.goToScan}
          onCancel={onClose}
        />
      )
    case 'done':
      return <DoneStep backupCodes={step.backupCodes} onClose={onClose} />
  }
}

interface TwoFactorWizardProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Whether the account has a password; null while that is still loading */
  withPassword: boolean | null
  onEnabled?: () => void
}

function TwoFactorWizardSteps({
  onOpenChange,
  withPassword,
  onEnabled,
}: Omit<TwoFactorWizardProps, 'open'>) {
  const intl = useIntl()
  const toast = useToast()
  const { step, finish, ...enrollment } = useTotpEnrollment(withPassword)

  const close = useCallback(() => onOpenChange(false), [onOpenChange])
  const verified = useCallback(() => {
    toast.add({
      title: intl.formatMessage(messages.twoFactorEnabled),
      type: 'success',
    })
    onEnabled?.()
    finish()
  }, [finish, intl, onEnabled, toast])

  return (
    <>
      {step.id !== 'password' && (
        <Dialog.Header title={intl.formatMessage(STEP_TITLES[step.id])} />
      )}
      <TwoFactorStepContent
        step={step}
        enrollment={enrollment}
        onVerified={verified}
        onClose={close}
      />
    </>
  )
}

export function TwoFactorWizard({ open, ...props }: TwoFactorWizardProps) {
  const intl = useIntl()
  return (
    <Dialog.Root open={open} onOpenChange={props.onOpenChange}>
      <Dialog.Window
        size="sm"
        aria-label={intl.formatMessage(STEP_TITLES.password)}
        className={framelessPanels}
      >
        <TwoFactorWizardSteps {...props} />
      </Dialog.Window>
    </Dialog.Root>
  )
}
