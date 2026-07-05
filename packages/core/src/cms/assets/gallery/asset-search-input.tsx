'use client'

import {
  type ChangeEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useState,
} from 'react'

import { Search } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Input } from '#ui/form/input'

import { messages } from './asset-gallery-toolbar.lang.js'

interface AssetSearchInputProps {
  /** Current committed search term. */
  value: string
  /** Called with the debounced term (150ms) or immediately on clear. */
  onValueChange: (value: string) => void
  placeholder?: string
}

export function AssetSearchInput({
  value,
  onValueChange,
  placeholder,
}: AssetSearchInputProps) {
  const intl = useIntl()
  const [localValue, setLocalValue] = useState(value)

  useEffect(() => {
    setLocalValue(value)
  }, [value])

  useEffect(() => {
    const handler = setTimeout(() => {
      onValueChange(localValue)
    }, 150)
    return () => clearTimeout(handler)
  }, [localValue, onValueChange])

  const handleChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setLocalValue(e.target.value)
  }, [])

  const handleClear = useCallback(() => {
    setLocalValue('')
    onValueChange('')
  }, [onValueChange])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Escape') handleClear()
    },
    [handleClear],
  )

  return (
    <Input
      type="text"
      placeholder={
        placeholder ?? intl.formatMessage(messages.searchPlaceholder)
      }
      value={localValue}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      aria-label={intl.formatMessage(messages.searchLabel)}
      startAdornment={<Search />}
      clearable
      onClear={handleClear}
    />
  )
}
