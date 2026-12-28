import { useCallback } from 'react'

import type { IChangeEvent } from '@rjsf/core'

/** Hands the values of a JSON form's change or submit to `onValues`. */
export function useFormValues<T>(
  onValues: (values: T) => void | Promise<unknown>,
) {
  return useCallback(
    (event: IChangeEvent<T>) => {
      if (!event.formData) return
      return onValues(event.formData)
    },
    [onValues],
  )
}
