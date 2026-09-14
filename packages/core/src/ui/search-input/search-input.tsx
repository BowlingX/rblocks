'use client'

import { type KeyboardEvent, useCallback } from 'react'

import { Search } from 'lucide-react'

import { Input } from '#ui/form/input'

import { useDebouncedSearch } from './use-debounced-search.js'

export interface SearchInputProps {
  /** Current committed search term. */
  value: string
  /** Called with the debounced term, or immediately on clear. */
  onValueChange: (value: string) => void
  placeholder?: string
  'aria-label': string
}

const DEBOUNCE_MS = 150

/** Debounced search box; Escape and the clear button reset it at once. */
export function SearchInput({
  value,
  onValueChange,
  placeholder,
  'aria-label': ariaLabel,
}: SearchInputProps) {
  const { localValue, handleChange, clear } = useDebouncedSearch(
    value,
    onValueChange,
    DEBOUNCE_MS,
  )

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Escape') clear()
    },
    [clear],
  )

  return (
    <Input
      type="text"
      placeholder={placeholder}
      value={localValue}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      aria-label={ariaLabel}
      startAdornment={<Search />}
      clearable
      onClear={clear}
    />
  )
}
