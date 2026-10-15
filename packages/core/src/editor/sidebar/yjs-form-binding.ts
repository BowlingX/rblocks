import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { get } from 'es-toolkit/compat'

import { setPath } from '#utils/set-path'

/**
 * RJSF IDs follow the pattern: "<idPrefix>_fieldName_nestedField_0_arrayItemField",
 * where the form's prefix has no underscores. For union/anyOf changes, IDs contain a
 * double underscore before the discriminator (e.g. "root_blocks_0__anyof_select"),
 * which we truncate at the empty segment.
 */
function rjsfIdToPath(id: string | undefined) {
  if (!id) return []
  const segments = id.split('_').slice(1)
  const emptyIndex = segments.indexOf('')
  return emptyIndex === -1 ? segments : segments.slice(0, emptyIndex)
}

type PendingFormData = Record<string, unknown> | null
type ProxyTarget = Record<string, unknown>

interface YjsFormBinding {
  pendingFormData: PendingFormData
  setPendingFormData: (value: PendingFormData) => void
  handleChange: (data: IChangeEvent, id: string | undefined) => void
}

export function useYjsFormBinding(
  getProxy: () => ProxyTarget | null,
): YjsFormBinding {
  const [pendingFormData, setPendingFormData] = useState<PendingFormData>(null)

  const handleChange = useCallback(
    (data: IChangeEvent, id: string | undefined) => {
      if (!id) return

      const hasErrors = data.errors.length > 0
      const hasPendingState = pendingFormData !== null

      if (hasErrors) {
        setPendingFormData(data.formData)
        return
      }

      const proxy = getProxy()
      if (!proxy) return

      if (hasPendingState) {
        for (const key of Object.keys(data.formData)) {
          proxy[key] = data.formData[key]
        }
        setPendingFormData(null)
        return
      }

      const path = rjsfIdToPath(id)
      if (path.length === 0) return
      const newValue = get(data.formData, path)
      setPath(proxy, path, newValue)
    },
    [getProxy, pendingFormData],
  )

  return { pendingFormData, setPendingFormData, handleChange }
}
