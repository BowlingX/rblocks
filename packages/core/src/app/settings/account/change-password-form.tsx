'use client'

import { useCallback } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'

import { useAuthClient } from '#app/auth/client.jsx'
import { useAuthErrorMessage } from '#app/auth/use-auth-error-message.js'
import { useAuthForm } from '#app/auth/use-auth-form.js'
import { FormActions } from '#app/ui/form-actions'
import {
  JsonForm,
  fieldErrorSchema,
  useJsonFormState,
} from '#ui/form/json-form'
import { useToast } from '#ui/toast'

import { messages } from './change-password-form.lang.js'
import {
  type ChangePasswordFormData,
  useChangePasswordSchemaProps,
} from './change-password-schema.js'
import { RequestPasswordResetButton } from './request-password-reset-button.js'

const INITIAL_DATA: ChangePasswordFormData = {
  currentPassword: '',
  newPassword: '',
  revokeOtherSessions: false,
}

export function ChangePasswordForm() {
  const intl = useIntl()
  const authClient = useAuthClient()
  const resolveAuthError = useAuthErrorMessage()
  const toast = useToast()
  const { extraErrors, submitting, clearExtraErrors, submit } = useAuthForm()
  const { formData, handleChange, reset, formKey } = useJsonFormState(
    INITIAL_DATA,
    clearExtraErrors,
  )
  const schemaProps = useChangePasswordSchemaProps()

  const handleSubmit = useCallback(
    (event: IChangeEvent<ChangePasswordFormData>) => {
      const data = event.formData
      if (!data) return
      return submit(
        () =>
          authClient.changePassword({
            currentPassword: data.currentPassword,
            newPassword: data.newPassword,
            revokeOtherSessions: data.revokeOtherSessions,
          }),
        {
          onSuccess: () => {
            reset()
            toast.add({
              title: intl.formatMessage(messages.passwordChanged),
              type: 'success',
            })
          },
          toErrorSchema: (error) => {
            if (error.code === 'INVALID_PASSWORD') {
              return fieldErrorSchema(
                intl.formatMessage(messages.currentPasswordIncorrect),
                'currentPassword',
              )
            }
            return fieldErrorSchema(
              resolveAuthError(error, messages.changeFailed),
            )
          },
        },
      )
    },
    [authClient, intl, reset, resolveAuthError, submit, toast],
  )

  return (
    <JsonForm<ChangePasswordFormData>
      key={formKey}
      plain
      title={intl.formatMessage(messages.changePassword)}
      aria-label={intl.formatMessage(messages.changePassword)}
      schema={schemaProps.jsonSchema}
      uiSchema={schemaProps.uiSchema}
      validator={schemaProps.validator}
      formData={formData}
      extraErrors={extraErrors}
      onChange={handleChange}
      onSubmit={handleSubmit}
    >
      <FormActions
        submitting={submitting}
        label={intl.formatMessage(messages.changePassword)}
        submittingLabel={intl.formatMessage(messages.changing)}
      />
      <RequestPasswordResetButton />
    </JsonForm>
  )
}
