import { useCallback } from 'react'

import type { ErrorSchema } from '@rjsf/utils'

import { useFormSubmitState } from '#ui/form/json-form'

export interface AuthActionError {
  code?: string | undefined
  message?: string | undefined
}

export interface AuthActionResult<T> {
  data: T | null
  error: AuthActionError | null
}

export interface SubmitOptions<T> {
  onSuccess?: (data: T) => void
  toErrorSchema: (error: AuthActionError) => ErrorSchema<unknown>
}

export function useAuthForm() {
  const {
    extraErrors,
    setExtraErrors,
    submitting,
    setSubmitting,
    clearExtraErrors,
  } = useFormSubmitState()

  const submit = useCallback(
    async <T>(
      action: () => Promise<AuthActionResult<T>>,
      { onSuccess, toErrorSchema }: SubmitOptions<T>,
    ) => {
      setSubmitting(true)
      setExtraErrors(undefined)
      try {
        const result = await action()
        if (result.error) {
          setExtraErrors(toErrorSchema(result.error))
        } else {
          onSuccess?.(result.data as T)
        }
      } catch (caught) {
        const message =
          caught instanceof Error && caught.message ? caught.message : undefined
        setExtraErrors(toErrorSchema({ message }))
      } finally {
        setSubmitting(false)
      }
    },
    [setExtraErrors, setSubmitting],
  )

  return { extraErrors, submitting, clearExtraErrors, submit }
}
