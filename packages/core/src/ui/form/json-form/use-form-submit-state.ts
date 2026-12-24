import { useCallback, useState } from 'react'

import type { ErrorSchema } from '@rjsf/utils'

export function useFormSubmitState() {
  const [extraErrors, setExtraErrors] = useState<ErrorSchema<unknown>>()
  const [submitting, setSubmittingState] = useState(false)

  const clearExtraErrors = useCallback(() => {
    setExtraErrors((current) => (current ? undefined : current))
  }, [])

  /** Starting a submission drops the errors of the one before. */
  const setSubmitting = useCallback((next: boolean) => {
    if (next) setExtraErrors(undefined)
    setSubmittingState(next)
  }, [])

  return {
    extraErrors,
    setExtraErrors,
    submitting,
    setSubmitting,
    clearExtraErrors,
  }
}
