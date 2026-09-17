'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

import type { Option } from '#ui/form/options.js'

import { valuesToItems } from './option-utils.js'

export type AsyncResolveFn<Value> = (
  values: Value[],
  signal: AbortSignal,
) => Promise<readonly Option<Value, string>[]>

function toValueList<Value>(
  value: Value | Value[] | null | undefined,
  multiple: boolean | undefined,
): Value[] {
  if (multiple) return (value as Value[]) || []
  return value == null ? [] : [value as Value]
}

/**
 * Resolve controlled values into display options for {@link AsyncCombobox} so
 * selected items render even before they appear in search results.
 */
export function useAsyncResolve<Value>(
  resolve: AsyncResolveFn<Value> | undefined,
  value: Value | Value[] | null | undefined,
  multiple: boolean | undefined,
) {
  const [resolved, setResolved] = useState<Option<Value, string>[]>([])
  const [failed, setFailed] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const values = useMemo(() => toValueList(value, multiple), [value, multiple])

  // oxlint-disable-next-line react-doctor/no-set-state-after-await-in-effect -- both updates are skipped once the effect's controller aborts
  useEffect(() => {
    if (values.length === 0 || !resolve) return

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setFailed(false)

    const run = async () => {
      try {
        const next = await resolve(values, controller.signal)
        if (!controller.signal.aborted) setResolved([...next])
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      }
    }
    void run()

    return () => controller.abort()
  }, [resolve, values])

  return { resolved: valuesToItems(values, resolved), failed }
}
