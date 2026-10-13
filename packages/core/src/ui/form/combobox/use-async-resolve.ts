'use client'

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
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
  value: Value | readonly Value[] | null | undefined,
  multiple: boolean | undefined,
) {
  if (multiple) return (value as readonly Value[]) || []
  return value == null ? [] : [value as Value]
}

function rawOption<Value>(value: Value) {
  return { value, label: String(value) }
}

function withoutLabelled<Value>(
  values: readonly Value[],
  labelled: readonly Option<Value, string>[],
) {
  const known = new Set(labelled.map((option) => option.value))
  return values.filter((value) => !known.has(value))
}

/** Labels the selected values of {@link AsyncCombobox}: picked results are remembered, anything else goes through `resolve`, and a new `resolveKey` resolves every selected value again; values it cannot label, or that have no `resolve`, fall back to the raw value. */
export function useAsyncResolve<Value>(
  resolve: AsyncResolveFn<Value> | undefined,
  value: Value | readonly Value[] | null | undefined,
  multiple: boolean | undefined,
  resolveKey?: unknown,
) {
  const [labelled, setLabelled] = useState<Option<Value, string>[]>([])
  const [unmatched, setUnmatched] = useState<Option<Value, string>[]>([])
  const [failed, setFailed] = useState(false)
  const resolvedKey = useRef(resolveKey)
  const values = useMemo(() => toValueList(value, multiple), [value, multiple])
  const known = useMemo(
    () => [...labelled, ...unmatched],
    [labelled, unmatched],
  )
  const getKnown = useEffectEvent(() => known)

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

  // oxlint-disable-next-line react-doctor/no-set-state-after-await-in-effect -- every update is skipped once the effect's controller aborts
  useEffect(() => {
    const unknown =
      resolvedKey.current === resolveKey
        ? withoutLabelled(values, getKnown())
        : [...values]
    if (unknown.length === 0 || !resolve) return

    const controller = new AbortController()
    setFailed(false)

    const run = async () => {
      try {
        const next = await resolve(unknown, controller.signal)
        if (controller.signal.aborted) return
        const fresh = new Set(unknown)
        const kept = (prev: Option<Value, string>[]) =>
          prev.filter((option) => !fresh.has(option.value))
        setLabelled((prev) => [...kept(prev), ...next])
        setUnmatched((prev) => [
          ...kept(prev),
          ...withoutLabelled(unknown, next).map((v) => rawOption(v)),
        ])
        resolvedKey.current = resolveKey
      } catch {
        if (controller.signal.aborted) return
        setFailed(true)
        setUnmatched((prev) => [...prev, ...unknown.map((v) => rawOption(v))])
      }
    }
    void run()

    return () => controller.abort()
  }, [resolve, values, resolveKey])

  const resolved = useMemo(() => {
    const labels = resolve
      ? known
      : [...known, ...values.map((selected) => rawOption(selected))]
    return findOptionsByValues(values, labels)
  }, [values, known, resolve])
  return {
    resolved,
    pending: resolved.length < values.length,
    failed,
    remember,
  }
}
