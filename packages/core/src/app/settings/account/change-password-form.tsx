'use client'

import { useCallback } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useAuthClient } from '#app/auth/client.jsx'
import { FormActions } from '#app/ui/form-actions'
import { JsonForm, fieldErrorSchema } from '#ui/form/json-form'

import { messages } from './change-password-form.lang.js'
import {
  type ChangePasswordFormData,
  useChangePasswordSchemaProps,
} from './change-password-schema.js'
import { RequestPasswordResetButton } from './request-password-reset-button.js'
import { useAccountForm } from './use-account-form.js'

const INITIAL_DATA: ChangePasswordFormData = {
  currentPassword: '',
  newPassword: '',
  revokeOtherSessions: false,
}

export function ChangePasswordForm() {
  const authClient = useAuthClient()
  const {
    intl,
    resolveAuthError,
    toast,
    extraErrors,
    submitting,
    submit,
    formData,
    handleChange,
    reset,
    formKey,
  } = useAccountForm(INITIAL_DATA)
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
