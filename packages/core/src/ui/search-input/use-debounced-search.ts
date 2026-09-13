'use client'

import { type ChangeEvent, useCallback, useEffect, useState } from 'react'

/** Mirrors a committed search term into local input state and commits edits after a pause; clearing commits at once. */
export function useDebouncedSearch(
  value: string,
  commit: (value: string) => void,
  debounceMs: number,
) {
  const [localValue, setLocalValue] = useState(value)
  const [syncedValue, setSyncedValue] = useState(value)
  if (value !== syncedValue) {
    setSyncedValue(value)
    setLocalValue(value)
  }

  useEffect(() => {
    const handler = setTimeout(() => commit(localValue), debounceMs)
    return () => clearTimeout(handler)
  }, [localValue, commit, debounceMs])

  const handleChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setLocalValue(event.target.value)
  }, [])

  const clear = useCallback(() => {
    setLocalValue('')
    commit('')
  }, [commit])

  return { localValue, handleChange, clear }
}
