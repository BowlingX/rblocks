import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'
import type { FieldPathList } from '@rjsf/utils'

import { createFormSession } from '#cms/forms'

/** A union's option picker reports the union's own id with this suffix. */
const UNION_SELECT_SUFFIX = /__(?:any|one)of_select$/u

export function useYjsFormBinding(
  getProxy: () => Record<string, unknown> | null,
) {
  const [session] = useState(createFormSession)
  const [pendingFormData, setPendingFormData] = useState<Record<
    string,
    unknown
  > | null>(null)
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

  const clearPending = useCallback(() => {
    session.clear()
    setPendingFormData(null)
  }, [session])

  const handleChange = useCallback(
    (data: IChangeEvent, id: string | undefined) => {
      if (!id) return
      session.change(getProxy(), {
        formData: data.formData,
        valid: data.errors.length === 0,
        path: fieldPaths.get(id.replace(UNION_SELECT_SUFFIX, '')),
      })
      setPendingFormData(session.formData())
    },
    [getProxy, session, fieldPaths],
  )

  return {
    pendingFormData,
    clearPending,
    registerFieldPath,
    handleChange,
  }
}
