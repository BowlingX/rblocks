'use client'

import { type ComponentProps, type ReactNode, useCallback } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { type IntlShape, useIntl } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { type PropsOf, defineComponent, field } from '#schema'
import { Alert } from '#ui/alert'
import {
  JsonForm,
  fieldErrorSchema,
  useJsonFormState,
} from '#ui/form/json-form'

import { messages } from './password-confirm-form.lang.js'
import styles from './styles.module.css'
import { useAuthErrorMessage } from './use-auth-error-message.js'
import { type AuthActionError, useAuthForm } from './use-auth-form.js'

function createPasswordDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'confirmPassword',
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

interface PasswordConfirmFormProps<T> {
  /** Rendered as the form's panel title (dialog-form style) */
  title: string
  /** Explains why the password is being asked for, shown above the actions */
  notice?: string
  label: string
  submittingLabel: string
  submitVariant?: ComponentProps<typeof FormActions>['submitVariant']
  /** Extra action beside the buttons, e.g. a switch to another confirmation method */
  leading?: ReactNode
  onCancel?: () => void
  action: (
    password: string,
  ) => Promise<{ data: T | null; error: AuthActionError | null }>
  onSuccess: (data: T) => void
}

/**
 * Password prompt for security-sensitive actions: 2FA enable/disable and
 * re-authenticating a session that is no longer fresh.
 */
export function PasswordConfirmForm<T>({
  title,
  notice,
  label,
  submittingLabel,
  submitVariant,
  leading,
  onCancel,
  action,
  onSuccess,
}: PasswordConfirmFormProps<T>) {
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
      {notice && (
        <Alert variant="info" className={styles['formAlert']}>
          {notice}
        </Alert>
      )}
      <FormActions
        submitting={submitting}
        leading={leading}
        label={label}
        submittingLabel={submittingLabel}
        submitVariant={submitVariant}
        panel
        onCancel={onCancel}
      />
    </JsonForm>
  )
}
