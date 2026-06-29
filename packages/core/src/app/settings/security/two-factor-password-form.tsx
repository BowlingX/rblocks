'use client'

import { type ComponentProps, useCallback } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { type IntlShape, useIntl } from 'react-intl'

import { useAuthErrorMessage } from '#app/auth/use-auth-error-message.js'
import { type AuthActionError, useAuthForm } from '#app/auth/use-auth-form.js'
import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { type PropsOf, defineComponent, field } from '#schema'
import {
  JsonForm,
  fieldErrorSchema,
  useJsonFormState,
} from '#ui/form/json-form'

import { messages } from './two-factor-password-form.lang.js'

function createPasswordDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'twoFactorPassword',
    props: field.object({
      password: field
        .password({
          label: intl.formatMessage(messages.passwordLabel),
          autocomplete: 'current-password',
        })
        .min(1, { message: intl.formatMessage(messages.passwordRequired) }),
    }),
  })
}

type PasswordFormData = PropsOf<ReturnType<typeof createPasswordDefinition>>

const INITIAL_DATA: PasswordFormData = { password: '' }

interface TwoFactorPasswordFormProps<T> {
  /** Rendered as the form's panel title (dialog-form style) */
  title: string
  label: string
  submittingLabel: string
  submitVariant?: ComponentProps<typeof FormActions>['submitVariant']
  onCancel?: () => void
  action: (
    password: string,
  ) => Promise<{ data: T | null; error: AuthActionError | null }>
  onSuccess: (data: T) => void
}

export function TwoFactorPasswordForm<T>({
  title,
  label,
  submittingLabel,
  submitVariant,
  onCancel,
  action,
  onSuccess,
}: TwoFactorPasswordFormProps<T>) {
  const intl = useIntl()
  const resolveAuthError = useAuthErrorMessage()
  const { extraErrors, submitting, clearExtraErrors, submit } = useAuthForm()
  const { formData, handleChange } = useJsonFormState(
    INITIAL_DATA,
    clearExtraErrors,
  )
  const passwordSchemaProps = useFormSchemaProps(createPasswordDefinition)

  const handleSubmit = useCallback(
    (event: IChangeEvent<PasswordFormData>) => {
      const password = event.formData?.password
      if (!password) return
      return submit(() => action(password), {
        onSuccess,
        toErrorSchema: (error) =>
          fieldErrorSchema(
            error.code === 'INVALID_PASSWORD'
              ? intl.formatMessage(messages.passwordIncorrect)
              : resolveAuthError(error),
            'password',
          ),
      })
    },
    [action, intl, onSuccess, resolveAuthError, submit],
  )

  return (
    <JsonForm<PasswordFormData>
      title={title}
      aria-label={title}
      schema={passwordSchemaProps.jsonSchema}
      uiSchema={passwordSchemaProps.uiSchema}
      validator={passwordSchemaProps.validator}
      formData={formData}
      extraErrors={extraErrors}
      onChange={handleChange}
      onSubmit={handleSubmit}
    >
      <FormActions
        submitting={submitting}
        label={label}
        submittingLabel={submittingLabel}
        submitVariant={submitVariant}
        panel
        onCancel={onCancel}
      />
    </JsonForm>
  )
}
