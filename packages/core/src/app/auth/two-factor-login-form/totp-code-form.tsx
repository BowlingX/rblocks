'use client'

import { type ReactNode, useCallback } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'

import { Button } from '#ui/button'
import { Field } from '#ui/form/field'
import { OtpInput, useOtpVerify } from '#ui/form/otp-field'
import { Switch } from '#ui/form/switch'
import { Panel } from '#ui/panel'

import styles from '../styles.module.css'
import { messages } from './totp-code-form.lang.js'

interface TotpCodeFormProps {
  trustDevice: boolean
  onTrustDeviceChange: (trustDevice: boolean) => void
  /** Verifies the code; resolves with an error message or `null` on success */
  onVerify: (code: string, trustDevice: boolean) => Promise<string | null>
  onUseBackupCode: () => void
  titlePrefix?: ReactNode
}

export function TotpCodeForm({
  trustDevice,
  onTrustDeviceChange,
  onVerify,
  onUseBackupCode,
  titlePrefix,
}: TotpCodeFormProps) {
  const intl = useIntl()
  const verify = useCallback(
    (code: string) => onVerify(code, trustDevice),
    [onVerify, trustDevice],
  )
  const totp = useOtpVerify(verify)

  return (
    <Panel.Root className={styles['root']}>
      <Panel.Header
        title={intl.formatMessage(messages.twoFactorTitle)}
        prefix={titlePrefix}
      />
      <Panel.Body className={styles['fields']}>
        <Field
          name="code"
          label={intl.formatMessage(messages.authenticatorCodeLabel)}
          labelPosition="top"
          helperText={intl.formatMessage(messages.authenticatorCodeHelper)}
          error={totp.error}
        >
          <OtpInput
            key={totp.attempt}
            length={6}
            initialFocus
            autoSubmit={false}
            disabled={totp.verifying}
            onValueComplete={totp.onComplete}
          />
        </Field>
        <Field
          name="trustDevice"
          label={intl.formatMessage(messages.trustDeviceLabel)}
        >
          <Switch checked={trustDevice} onCheckedChange={onTrustDeviceChange} />
        </Field>
      </Panel.Body>
      <Panel.Footer>
        <Button type="button" variant="ghost" onClick={onUseBackupCode}>
          <FormattedMessage defaultMessage="Use a backup code" />
        </Button>
      </Panel.Footer>
    </Panel.Root>
  )
}
