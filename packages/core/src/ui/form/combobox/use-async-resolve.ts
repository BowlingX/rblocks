'use client'

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
} from 'react'

import {
  type Option,
  type Options,
  findOptionsByValues,
} from '#ui/form/options.js'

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

function withoutLabelled<Value>(
  values: readonly Value[],
  labelled: readonly Option<Value, string>[],
) {
  const known = new Set(labelled.map((option) => option.value))
  return values.filter((value) => !known.has(value))
}

/** Labels the selected values of {@link AsyncCombobox}: picked results are remembered, anything else goes through `resolve`. */
export function useAsyncResolve<Value>(
  resolve: AsyncResolveFn<Value> | undefined,
  value: Value | Value[] | null | undefined,
  multiple: boolean | undefined,
) {
  const [labelled, setLabelled] = useState<Option<Value, string>[]>([])
  const [failed, setFailed] = useState(false)
  const values = useMemo(() => toValueList(value, multiple), [value, multiple])
  const getLabelled = useEffectEvent(() => labelled)

  const remember = useCallback(
    (
      next: Value | Value[] | null,
      options: readonly Options<Value, string>[],
    ) => {
      setLabelled((prev) => {
        const unlabelled = withoutLabelled(toValueList(next, multiple), prev)
        const picked = findOptionsByValues(unlabelled, options)
        return picked.length > 0 ? [...prev, ...picked] : prev
      })
    },
    [multiple],
  )

  // oxlint-disable-next-line react-doctor/no-set-state-after-await-in-effect -- both updates are skipped once the effect's controller aborts
  useEffect(() => {
    const unknown = withoutLabelled(values, getLabelled())
    if (unknown.length === 0 || !resolve) return

    const controller = new AbortController()
    setFailed(false)

    const run = async () => {
      try {
        const next = await resolve(unknown, controller.signal)
        if (!controller.signal.aborted && next.length > 0) {
          setLabelled((prev) => [...prev, ...next])
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      }
    }
    void run()

    return () => controller.abort()
  }, [resolve, values])

  const resolved = useMemo(
    () => findOptionsByValues(values, labelled),
    [values, labelled],
  )
  return {
    resolved,
    pending: resolved.length < values.length,
    failed,
    remember,
  }
}
