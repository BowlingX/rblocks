'use client'

import { useIntl } from 'react-intl'

import { useAuthErrorMessage } from '#app/auth/use-auth-error-message.js'
import { useAuthForm } from '#app/auth/use-auth-form.js'
import { useJsonFormState } from '#ui/form/json-form'
import { useToast } from '#ui/toast'

/** The shared wiring behind the account settings forms: intl, submit state and form state. */
export function useAccountForm<T>(initialData: T) {
  const intl = useIntl()
  const resolveAuthError = useAuthErrorMessage()
  const toast = useToast()
  const { extraErrors, submitting, clearExtraErrors, submit } = useAuthForm()
  const { formData, handleChange, reset, formKey } = useJsonFormState(
    initialData,
    clearExtraErrors,
  )
  return {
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
  }
}
