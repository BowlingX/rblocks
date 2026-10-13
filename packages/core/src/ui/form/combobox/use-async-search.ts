'use client'

import { useCallback, useEffect, useRef, useState, useTransition } from 'react'

import type { ComboboxRootChangeEventDetails } from '@base-ui/react/combobox'

import type { Options } from '#ui/form/options.js'

import { useTimeout } from '#utils/use-timeout.js'

export type AsyncSearchFn<Value> = (
  query: string,
  signal: AbortSignal,
) => Promise<readonly Options<Value, string>[]>

const NO_OPTIONS: readonly Options<never, string>[] = []

function useSearchRequest<Value>(
  search: AsyncSearchFn<Value>,
  cancelDebounce: () => void,
) {
  const [options, setOptions] =
    useState<readonly Options<Value, string>[]>(NO_OPTIONS)
  const [isPending, startTransition] = useTransition()
  const [isSearching, setIsSearching] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [failed, setFailed] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const cancel = useCallback(() => {
    cancelDebounce()
    abortRef.current?.abort()
  }, [cancelDebounce])

  const reset = useCallback(() => {
    cancel()
    setOptions(NO_OPTIONS)
    setIsSearching(false)
    setHasSearched(false)
    setFailed(false)
  }, [cancel])

  const run = useCallback(
    (query: string) => {
      cancel()
      const controller = new AbortController()
      abortRef.current = controller
      setFailed(false)
      setIsSearching(true)

      startTransition(async () => {
        try {
          const results = await search(query, controller.signal)
          if (controller.signal.aborted) return
          startTransition(() => {
            setOptions(results)
            setHasSearched(true)
          })
        } catch {
          if (!controller.signal.aborted) setFailed(true)
        } finally {
          if (!controller.signal.aborted) setIsSearching(false)
        }
      })
    },
    [cancel, search],
  )

  useEffect(() => cancel, [cancel])

  return {
    state: { options, isPending, isSearching, hasSearched, failed },
    cancel,
    reset,
    run,
  }
}

/**
 * Debounced, abortable async option search for {@link AsyncCombobox}, wired
 * to the Base UI combobox callbacks. Only typed input searches; an input below
 * `minChars` or a completed close drops the results, and `minChars` of 0 also
 * loads the unfiltered list when the popup opens.
 */
export function useAsyncSearch<Value>(
  search: AsyncSearchFn<Value>,
  debounce: number,
  minChars: number,
) {
  const { schedule, cancel: cancelDebounce } = useTimeout()
  const { state, cancel, reset, run } = useSearchRequest(search, cancelDebounce)

  const handleInputChange = useCallback(
    (query: string, { reason }: ComboboxRootChangeEventDetails) => {
      if (reason === 'input-clear') return
      cancelDebounce()
      if (query.trim().length < minChars) reset()
      else if (reason === 'input-change') schedule(() => run(query), debounce)
    },
    [cancelDebounce, debounce, minChars, reset, run, schedule],
  )

  const handleOpenChange = useCallback(
    (open: boolean, { reason }: ComboboxRootChangeEventDetails) => {
      if (!open) cancel()
      else if (minChars === 0 && reason !== 'input-change') run('')
    },
    [cancel, minChars, run],
  )

  const handleOpenChangeComplete = useCallback(
    (open: boolean) => {
      if (!open) reset()
    },
    [reset],
  )

  return {
    ...state,
    handleInputChange,
    handleOpenChange,
    handleOpenChangeComplete,
  }
}
