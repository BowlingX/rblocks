'use client'

import { useCallback } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'

import { Button } from '#ui/button'
import { CopyField, CopyTextButton } from '#ui/copy-button'
import { Dialog } from '#ui/dialog'
import { Field } from '#ui/form/field'
import { OtpInput } from '#ui/form/otp-field'
import { Text } from '#ui/text'

import { TotpQrCode } from './totp-qr-code.js'
import { messages } from './two-factor-steps.lang.js'
import styles from './two-factor-steps.module.css'

function totpSecret(totpURI: string) {
  return URL.parse(totpURI)?.searchParams.get('secret')
}

interface ScanStepProps {
  totpURI: string
  onNext: () => void
  onCancel: () => void
}

export function ScanStep({ totpURI, onNext, onCancel }: ScanStepProps) {
  const secret = totpSecret(totpURI)
  return (
    <>
      <Dialog.Body gap="md">
        <Text variant="secondary" size="sm">
          <FormattedMessage defaultMessage="Scan this QR code with your preferred authenticator app (e.g. 1Password, Google Authenticator)." />
        </Text>
        <div className={styles['qrWrapper']}>
          <TotpQrCode value={totpURI} />
        </div>
        {secret && (
          <CopyField
            labelPosition="top"
            label={
              <FormattedMessage defaultMessage="Can’t scan? Enter this secret manually:" />
            }
            value={secret}
          />
        )}
      </Dialog.Body>
      <Dialog.Footer>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          <FormattedMessage defaultMessage="Cancel" />
        </Button>
        <Button type="button" variant="primary" size="sm" onClick={onNext}>
          <FormattedMessage defaultMessage="Next" />
        </Button>
      </Dialog.Footer>
    </>
  )
}

interface VerifyStepProps {
  verifying: boolean
  error: string | null
  attempt: number
  onComplete: (code: string) => void
  onBack: () => void
  onCancel: () => void
}

export function VerifyStep({
  verifying,
  error,
  attempt,
  onComplete,
  onBack,
  onCancel,
}: VerifyStepProps) {
  const intl = useIntl()
  return (
    <>
      <Dialog.Body gap="md">
        <Text variant="secondary" size="sm">
          <FormattedMessage defaultMessage="Enter the six-digit code from your authenticator app to confirm the setup." />
        </Text>
        <Field
          name="code"
          label={intl.formatMessage(messages.authenticatorCode)}
          labelPosition="top"
          error={error}
        >
          <OtpInput
            key={attempt}
            length={6}
            initialFocus
            autoSubmit={false}
            disabled={verifying}
            onValueComplete={onComplete}
          />
        </Field>
      </Dialog.Body>
      <Dialog.Footer>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          <FormattedMessage defaultMessage="Cancel" />
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>
          <FormattedMessage defaultMessage="Back" />
        </Button>
      </Dialog.Footer>
    </>
  )
}

interface DoneStepProps {
  backupCodes: string[]
  onClose: () => void
}

export function DoneStep({ backupCodes, onClose }: DoneStepProps) {
  const codes = useCallback(() => backupCodes.join('\n'), [backupCodes])
  return (
    <>
      <Dialog.Banner variant="warning">
        <FormattedMessage defaultMessage="Store these backup codes in a safe place. Each code can be used once to sign in if you lose access to your authenticator app." />
      </Dialog.Banner>
      <Dialog.Body gap="md">
        <ul className={styles['backupCodes']}>
          {backupCodes.map((code) => (
            <li key={code}>
              <code>{code}</code>
            </li>
          ))}
        </ul>
        <div>
          <CopyTextButton variant="ghost" size="sm" value={codes}>
            <FormattedMessage defaultMessage="Copy codes" />
          </CopyTextButton>
        </div>
      </Dialog.Body>
      <Dialog.Footer>
        <Button type="button" variant="primary" size="sm" onClick={onClose}>
          <FormattedMessage defaultMessage="I saved these codes" />
        </Button>
      </Dialog.Footer>
    </>
  )
}
