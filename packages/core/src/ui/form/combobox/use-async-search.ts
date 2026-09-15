'use client'

import { useCallback, useEffect, useRef, useState, useTransition } from 'react'

import type { Options } from '#ui/form/options.js'

export type AsyncSearchFn<Value> = (
  query: string,
  signal: AbortSignal,
) => Promise<readonly Options<Value, string>[]>

/**
 * Debounced, abortable async option search for {@link AsyncCombobox}. Owns the
 * request lifecycle (debounce, abort, transition) and search status flags.
 */
export function useAsyncSearch<Value>(
  search: AsyncSearchFn<Value>,
  debounce: number,
  minChars: number,
) {
  const [options, setOptions] = useState<readonly Options<Value, string>[]>([])
  const [isPending, startTransition] = useTransition()
  const [isSearching, setIsSearching] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [failed, setFailed] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleInputChange = useCallback(
    (query: string) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current)
      }

      if (query.length < minChars) {
        setOptions([])
        setIsSearching(false)
        setHasSearched(false)
        setFailed(false)
        abortRef.current?.abort()
        return
      }

      setFailed(false)

      debounceRef.current = setTimeout(() => {
        abortRef.current?.abort()
        const controller = new AbortController()
        abortRef.current = controller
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
      }, debounce)
    },
    [search, debounce, minChars],
  )

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [])

  return {
    options,
    isPending,
    isSearching,
    hasSearched,
    failed,
    handleInputChange,
  }
}
