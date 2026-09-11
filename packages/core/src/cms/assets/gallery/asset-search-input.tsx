'use client'

import { useIntl } from 'react-intl'

import { SearchInput } from '#ui/search-input'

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
  return (
    <SearchInput
      value={value}
      onValueChange={onValueChange}
      placeholder={
        placeholder ?? intl.formatMessage(messages.searchPlaceholder)
      }
      aria-label={intl.formatMessage(messages.searchLabel)}
    />
  )
}
