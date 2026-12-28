import { useCallback } from 'react'

import type { IChangeEvent } from '@rjsf/core'

/** Hands the submitted values of a JSON form to `onSubmit`. */
export function useSubmitValues<T>(
  onSubmit: (values: T) => void | Promise<unknown>,
) {
  return useCallback(
    (event: IChangeEvent<T>) => {
      if (!event.formData) return
      return onSubmit(event.formData)
    },
    [onSubmit],
  )
}
