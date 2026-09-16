'use client'

import { useCallback } from 'react'

import type { IChangeEvent } from '@rjsf/core'
import type { ErrorSchema } from '@rjsf/utils'

import { cx } from 'cva'
import { type IntlShape, FormattedMessage, useIntl } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { type PropsOf, defineComponent, field } from '#schema'
import { Button } from '#ui/button'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'
import { framelessPanels, Panel } from '#ui/panel'

import { newPasswordField } from './new-password-field.js'
import { messages } from './reset-password-form.lang.js'
import { messages as screenMessages } from './reset-password-screen.lang.js'
import { SetUpPasskeyButton } from './set-up-passkey-button.js'
import {
  ProviderSignIn,
  type ProviderSignInProps,
} from './sso/provider-sign-in-buttons.js'
import styles from './styles.module.css'

const createResetPasswordDefinition = (intl: IntlShape) =>
  defineComponent({
    type: 'resetPassword',
    props: field.object({
      newPassword: newPasswordField(intl, { labelPosition: 'top' }),
    }),
  })

export type ResetPasswordFormValues = PropsOf<
  ReturnType<typeof createResetPasswordDefinition>
>

const INITIAL_DATA: ResetPasswordFormValues = { newPassword: '' }

interface ResetPasswordFormProps extends ProviderSignInProps {
  /** The link came from an invitation: the user sets a first password */
  invite?: boolean
  submitting?: boolean
  extraErrors?: ErrorSchema<unknown>
  /** Fires on any value change, e.g. to clear server-side errors */
  onValuesChange?: () => void
  onFormSubmit: (values: ResetPasswordFormValues) => void | Promise<unknown>
  /** Offers registering a passkey instead of choosing a password */
  onSetUpPasskey?: () => void
}

export const ResetPasswordForm = ({
  invite = false,
  submitting = false,
  extraErrors,
  onValuesChange,
  onFormSubmit,
  providers,
  onProviderSignIn,
  onSetUpPasskey,
}: ResetPasswordFormProps) => {
  const intl = useIntl()
  const title = intl.formatMessage(
    invite ? screenMessages.setPasswordTitle : messages.title,
  )
  const schemaProps = useFormSchemaProps(createResetPasswordDefinition)
  const { formData, handleChange } = useJsonFormState(
    INITIAL_DATA,
    onValuesChange,
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<ResetPasswordFormValues>) => {
      if (!event.formData) return
      return onFormSubmit(event.formData)
    },
    [onFormSubmit],
  )

  return (
    <JsonForm<ResetPasswordFormValues>
      title={title}
      aria-label={title}
      className={cx(styles['card'], framelessPanels)}
      schema={schemaProps.jsonSchema}
      uiSchema={schemaProps.uiSchema}
      validator={schemaProps.validator}
      formData={formData}
      extraErrors={extraErrors}
      onChange={handleChange}
      onSubmit={handleSubmit}
    >
      <ProviderSignIn
        providers={providers}
        onProviderSignIn={onProviderSignIn}
        submitting={submitting}
        labelled
      >
        {onSetUpPasskey ? (
          <SetUpPasskeyButton disabled={submitting} onClick={onSetUpPasskey} />
        ) : null}
      </ProviderSignIn>
      <Panel.Footer>
        <Button type="submit" variant="primary" disabled={submitting}>
          {submitting ? (
            <FormattedMessage defaultMessage="Saving…" />
          ) : (
            <FormattedMessage defaultMessage="Set new password" />
          )}
        </Button>
      </Panel.Footer>
    </JsonForm>
  )
}
