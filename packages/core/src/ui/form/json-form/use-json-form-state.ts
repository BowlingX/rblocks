import { useCallback, useRef, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

export function useJsonFormState<T>(
  initialData: T,
  onValuesChange?: (values: T) => void,
) {
  const [formData, setFormData] = useState<T>(initialData)
  const [formKey, setFormKey] = useState(0)
  const dirtyRef = useRef(false)

  const handleChange = useCallback(
    (event: IChangeEvent<T>) => {
      dirtyRef.current = true
      const values = event.formData ?? initialData
      setFormData(values)
      onValuesChange?.(values)
    },
    [initialData, onValuesChange],
  )

  /**
   * Restores the initial data and bumps `formKey`. Pass `formKey` as `key` on
   * the JsonForm so the reset also remounts it, clearing touched/submitted
   * validation state.
   */
  const reset = useCallback(() => {
    if (!dirtyRef.current) return
    dirtyRef.current = false
    setFormData(initialData)
    setFormKey((current) => current + 1)
  }, [initialData])

  /** Writes values the user did not type, e.g. from a template picker. */
  const setValues = useCallback((values: T) => {
    dirtyRef.current = true
    setFormData(values)
  }, [])

  return { formData, handleChange, setValues, reset, formKey }
}
