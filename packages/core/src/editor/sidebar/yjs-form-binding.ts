import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'
import type { FieldPathList } from '@rjsf/utils'

import { type PendingForm, applyFormChange } from './form-write.js'

/** A union's option picker reports the union's own id with this suffix. */
const UNION_SELECT_SUFFIX = /__(?:any|one)of_select$/u

export function useYjsFormBinding(
  getProxy: () => Record<string, unknown> | null,
) {
  const [pending, setPending] = useState<PendingForm | null>(null)
  const [fieldPaths] = useState(() => new Map<string, FieldPathList>())

  const registerFieldPath = useCallback(
    (id: string, path: FieldPathList) => {
      fieldPaths.set(id, path)
      return () => {
        if (fieldPaths.get(id) === path) fieldPaths.delete(id)
      }
    },
    [fieldPaths],
  )

  const clearPending = useCallback(() => setPending(null), [])

  const handleChange = useCallback(
    (data: IChangeEvent, id: string | undefined) => {
      if (!id) return
      const next = applyFormChange(getProxy(), {
        formData: data.formData,
        valid: data.errors.length === 0,
        path: fieldPaths.get(id.replace(UNION_SELECT_SUFFIX, '')),
        pending,
      })
      if (next !== pending) setPending(next)
    },
    [getProxy, pending, fieldPaths],
  )

  return {
    pendingFormData: pending?.formData ?? null,
    clearPending,
    registerFieldPath,
    handleChange,
  }
}
