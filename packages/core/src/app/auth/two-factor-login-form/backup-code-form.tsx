'use client'

import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { cx } from 'cva'
import { type IntlShape, FormattedMessage, useIntl } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { type PropsOf, defineComponent, field } from '#schema'
import { Button } from '#ui/button'
import { JsonForm, fieldErrorSchema } from '#ui/form/json-form'
import { framelessPanels, Panel } from '#ui/panel'

import styles from '../styles.module.css'
import { messages } from './backup-code-form.lang.js'

const createBackupCodeDefinition = (intl: IntlShape) =>
  defineComponent({
    type: 'backupCode',
    props: field.object({
      code: field
        .string({
          label: intl.formatMessage(messages.backupCodeLabel),
          autocomplete: 'one-time-code',
        })
        .min(1, { message: intl.formatMessage(messages.backupCodeRequired) }),
      trustDevice: field.boolean({
        label: intl.formatMessage(messages.trustDeviceLabel),
      }),
    }),
  })

type BackupCodeFormData = PropsOf<ReturnType<typeof createBackupCodeDefinition>>

interface BackupCodeFormProps {
  trustDevice: boolean
  onTrustDeviceChange: (trustDevice: boolean) => void
  /** Verifies the code; resolves with an error message or `null` on success */
  onVerify: (code: string, trustDevice: boolean) => Promise<string | null>
  onUseAuthenticator: () => void
  titlePrefix?: ReactNode
}

export function BackupCodeForm({
  trustDevice,
  onTrustDeviceChange,
  onVerify,
  onUseAuthenticator,
  titlePrefix,
}: BackupCodeFormProps) {
  const intl = useIntl()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)

  const backupCodeSchemaProps = useFormSchemaProps(createBackupCodeDefinition)

  const formData = useMemo<BackupCodeFormData>(
    () => ({ code, trustDevice }),
    [code, trustDevice],
  )

  const extraErrors = useMemo(
    () => (error ? fieldErrorSchema(error, 'code') : undefined),
    [error],
  )

  const handleChange = useCallback(
    (event: IChangeEvent<BackupCodeFormData>) => {
      setCode(event.formData?.code ?? '')
      onTrustDeviceChange(event.formData?.trustDevice ?? false)
      setError(null)
    },
    [onTrustDeviceChange],
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<BackupCodeFormData>) => {
      const submittedCode = event.formData?.code.trim()
      const useTrustDevice = event.formData?.trustDevice ?? false
      if (!submittedCode || submittingRef.current) return
      submittingRef.current = true
      setSubmitting(true)
      setError(null)
      const run = async () => {
        try {
          setError(await onVerify(submittedCode, useTrustDevice))
        } catch {
          setError(intl.formatMessage(messages.genericError))
        } finally {
          submittingRef.current = false
          setSubmitting(false)
        }
      }
      void run()
    },
    [intl, onVerify],
  )

  return (
    <JsonForm<BackupCodeFormData>
      title={intl.formatMessage(messages.twoFactorTitle)}
      titlePrefix={titlePrefix}
      aria-label={intl.formatMessage(messages.twoFactorTitle)}
      className={cx(styles['card'], framelessPanels)}
      schema={backupCodeSchemaProps.jsonSchema}
      uiSchema={backupCodeSchemaProps.uiSchema}
      validator={backupCodeSchemaProps.validator}
      formData={formData}
      extraErrors={extraErrors}
      onChange={handleChange}
      onSubmit={handleSubmit}
    >
      <Panel.Footer>
        <Button type="button" variant="ghost" onClick={onUseAuthenticator}>
          <FormattedMessage defaultMessage="Use authenticator code" />
        </Button>
        <Button type="submit" variant="primary" disabled={submitting}>
          {submitting ? (
            <FormattedMessage defaultMessage="Verifying…" />
          ) : (
            <FormattedMessage defaultMessage="Verify" />
          )}
        </Button>
      </Panel.Footer>
    </JsonForm>
  )
}
