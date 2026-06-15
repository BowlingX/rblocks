import { useCallback } from 'react'

import type { ErrorSchema } from '@rjsf/utils'

import { useFormSubmitState } from '#ui/form/json-form'

export function useCreateNodeForm() {
  const {
    extraErrors,
    setExtraErrors,
    submitting,
    setSubmitting,
    clearExtraErrors,
  } = useFormSubmitState()

  const submit = useCallback(
    async <TResult>(
      action: () => Promise<TResult>,
      onCreated: ((result: TResult) => void) | undefined,
      toErrorSchema: (error: unknown) => ErrorSchema<unknown>,
    ) => {
      setSubmitting(true)
      setExtraErrors(undefined)
      try {
        const result = await action()
        onCreated?.(result)
      } catch (caught) {
        setExtraErrors(toErrorSchema(caught))
      } finally {
        setSubmitting(false)
      }
    },
    [setExtraErrors, setSubmitting],
  )

  return { extraErrors, submitting, clearExtraErrors, submit }
}
