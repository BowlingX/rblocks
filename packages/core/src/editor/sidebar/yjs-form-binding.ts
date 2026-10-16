import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'
import type { FieldPathList } from '@rjsf/utils'

import { isEqual } from 'es-toolkit'
import { get } from 'es-toolkit/compat'

import { getFormSnapshot } from '#cms'
import { setPath } from '#utils/set-path'

import { mergeFormChanges } from './form-merge.js'

/** A union's option picker reports the union's own id with this suffix. */
const UNION_SELECT_SUFFIX = /__(?:any|one)of_select$/u

type FormData = Record<string, unknown>
type ProxyTarget = Record<string, unknown>

interface Pending {
  formData: FormData
  /** The document as it stood when the form turned invalid. */
  baseline: FormData
}

function writeMerged(proxy: ProxyTarget, baseline: FormData, form: FormData) {
  const live = getFormSnapshot(proxy) ?? {}
  const merged = mergeFormChanges(baseline, form, live) as FormData
  for (const key of new Set([...Object.keys(live), ...Object.keys(merged)])) {
    if (isEqual(live[key], merged[key])) continue
    if (merged[key] === undefined) delete proxy[key]
    else proxy[key] = merged[key]
  }
}

function heldInvalid(
  pending: Pending | null,
  proxy: ProxyTarget | null,
  formData: FormData,
): Pending {
  const baseline = pending?.baseline ?? (proxy && getFormSnapshot(proxy))
  return { formData, baseline: baseline ?? {} }
}

function writeField(
  proxy: ProxyTarget,
  path: FieldPathList | undefined,
  formData: FormData,
) {
  if (path?.length) setPath(proxy, path.map(String), get(formData, path))
}

export function useYjsFormBinding(getProxy: () => ProxyTarget | null) {
  const [pending, setPending] = useState<Pending | null>(null)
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
      const proxy = getProxy()

      if (data.errors.length > 0) {
        setPending(heldInvalid(pending, proxy, data.formData))
      } else if (proxy && pending) {
        writeMerged(proxy, pending.baseline, data.formData)
        setPending(null)
      } else if (proxy) {
        const path = fieldPaths.get(id.replace(UNION_SELECT_SUFFIX, ''))
        writeField(proxy, path, data.formData)
      }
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
