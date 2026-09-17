'use client'

import { useCallback, useState } from 'react'

import type { ComboboxRootChangeEventDetails } from '@base-ui/react/combobox'

type OpenChangeHandler = (
  open: boolean,
  details: ComboboxRootChangeEventDetails,
) => void

export function useCloseSnapshot(
  query: string,
  onOpenChange?: OpenChangeHandler,
) {
  const [closing, setClosing] = useState<{
    query: string
    instant: boolean
  } | null>(null)

  const handleOpenChange = useCallback<OpenChangeHandler>(
    (open, details) => {
      setClosing(
        open ? null : { query, instant: details.reason === 'item-press' },
      )
      onOpenChange?.(open, details)
    },
    [query, onOpenChange],
  )

  return {
    listQuery: closing?.query ?? query,
    instant: closing?.instant ?? false,
    handleOpenChange,
  }
}
