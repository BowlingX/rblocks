'use client'

import { useCallback, useEffect, useRef, useState, useTransition } from 'react'

import type { ComboboxRootChangeEventDetails } from '@base-ui/react/combobox'

import type { Options } from '#ui/form/options.js'

export type AsyncSearchFn<Value> = (
  query: string,
  signal: AbortSignal,
) => Promise<readonly Options<Value, string>[]>

const NO_OPTIONS: readonly Options<never, string>[] = []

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
  const [options, setOptions] =
    useState<readonly Options<Value, string>[]>(NO_OPTIONS)
  const [isPending, startTransition] = useTransition()
  const [isSearching, setIsSearching] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [failed, setFailed] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cancel = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    abortRef.current?.abort()
  }, [])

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
          if (!controller.signal.aborted) {
            setOptions(results)
            setHasSearched(true)
          }
        } catch {
          if (!controller.signal.aborted) setFailed(true)
        } finally {
          if (!controller.signal.aborted) {
            setIsSearching(false)
          }
        }
      })
    },
    [cancel, search],
  )

  const handleInputChange = useCallback(
    (query: string, { reason }: ComboboxRootChangeEventDetails) => {
      if (reason === 'input-clear') return
      if (debounceRef.current) clearTimeout(debounceRef.current)
      if (query.trim().length < minChars) {
        reset()
      } else if (reason === 'input-change') {
        debounceRef.current = setTimeout(() => run(query), debounce)
      }
    },
    [debounce, minChars, reset, run],
  )

  const handleOpenChange = useCallback(
    (open: boolean, { reason }: ComboboxRootChangeEventDetails) => {
      if (!open) {
        cancel()
      } else if (minChars === 0 && reason !== 'input-change') {
        run('')
      }
    },
    [cancel, minChars, run],
  )

  const handleOpenChangeComplete = useCallback(
    (open: boolean) => {
      if (!open) reset()
    },
    [reset],
  )

  useEffect(() => cancel, [cancel])

  return {
    options,
    isPending,
    isSearching,
    hasSearched,
    failed,
    handleInputChange,
    handleOpenChange,
    handleOpenChangeComplete,
  }
}
