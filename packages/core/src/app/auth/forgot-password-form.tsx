'use client'

import { useCallback } from 'react'

import type { IChangeEvent } from '@rjsf/core'
import type { ErrorSchema } from '@rjsf/utils'

import { cx } from 'cva'
import { ChevronLeft } from 'lucide-react'
import { type IntlShape, FormattedMessage, useIntl } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { type PropsOf, defineComponent, field } from '#schema'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'
import { IconButton } from '#ui/icon-button'
import { framelessPanels, Panel } from '#ui/panel'

import { messages } from './forgot-password-form.lang.js'
import styles from './styles.module.css'

const createForgotPasswordDefinition = (intl: IntlShape) =>
  defineComponent({
    type: 'forgotPassword',
    props: field.object({
      email: field.email({
        label: intl.formatMessage(messages.emailLabel),
        autocomplete: 'username',
      }),
    }),
  })

export type ForgotPasswordFormValues = PropsOf<
  ReturnType<typeof createForgotPasswordDefinition>
>

const INITIAL_DATA: ForgotPasswordFormValues = { email: '' }

interface ForgotPasswordFormProps {
  submitting?: boolean
  /** Shows the neutral "link sent" confirmation */
  sent?: boolean
  extraErrors?: ErrorSchema<unknown>
  /** Fires on any value change, e.g. to clear server-side errors */
  onValuesChange?: () => void
  onFormSubmit: (values: ForgotPasswordFormValues) => void | Promise<unknown>
  /** When provided, renders a back button in the panel header */
  onBack?: () => void
}

export const ForgotPasswordForm = ({
  submitting = false,
  sent = false,
  extraErrors,
  onValuesChange,
  onFormSubmit,
  onBack,
}: ForgotPasswordFormProps) => {
  const intl = useIntl()
  const schemaProps = useFormSchemaProps(createForgotPasswordDefinition)
  const { formData, handleChange } = useJsonFormState(
    INITIAL_DATA,
    onValuesChange,
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<ForgotPasswordFormValues>) => {
      if (!event.formData) return
      return onFormSubmit(event.formData)
    },
    [onFormSubmit],
  )

  return (
    <JsonForm<ForgotPasswordFormValues>
      title={intl.formatMessage(messages.title)}
      aria-label={intl.formatMessage(messages.title)}
      className={cx(styles['card'], framelessPanels)}
      titlePrefix={
        onBack ? (
          <IconButton
            variant="ghost"
            size="sm"
            aria-label={intl.formatMessage(messages.backToLogin)}
            onClick={onBack}
          >
            <ChevronLeft />
          </IconButton>
        ) : undefined
      }
      schema={schemaProps.jsonSchema}
      uiSchema={schemaProps.uiSchema}
      validator={schemaProps.validator}
      formData={formData}
      extraErrors={extraErrors}
      onChange={handleChange}
      onSubmit={handleSubmit}
    >
      {sent && (
        <Alert variant="success" className={styles['formAlert']}>
          <FormattedMessage defaultMessage="If an account exists for this address, we’ve sent a link to reset your password." />
        </Alert>
      )}
      <Panel.Footer>
        <Button type="submit" variant="primary" disabled={submitting}>
          {submitting ? (
            <FormattedMessage defaultMessage="Sending…" />
          ) : (
            <FormattedMessage defaultMessage="Send reset link" />
          )}
        </Button>
      </Panel.Footer>
    </JsonForm>
  )
}
