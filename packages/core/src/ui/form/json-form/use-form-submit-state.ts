import { useCallback, useState } from 'react'

import type { ErrorSchema } from '@rjsf/utils'

export function useFormSubmitState() {
  const [extraErrors, setExtraErrors] = useState<ErrorSchema<unknown>>()
  const [submitting, setSubmitting] = useState(false)

  const clearExtraErrors = useCallback(() => {
    setExtraErrors((current) => (current ? undefined : current))
  }, [])

  return {
    extraErrors,
    setExtraErrors,
    submitting,
    setSubmitting,
    clearExtraErrors,
  }
}
