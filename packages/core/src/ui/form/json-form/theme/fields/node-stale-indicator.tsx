'use client'

import { RefreshButton } from '#ui/refresh-button'
import { useExternalDataContext } from '#ui/form/json-form/theme/external-data-context.jsx'

export function NodeStaleIndicator() {
  const ctx = useExternalDataContext()
  if (!ctx?.hasExternalFields) return null

  const { staleFields, isLoading, refreshNode } = ctx

  return (
    <RefreshButton
      loading={isLoading}
      stale={staleFields.length > 0}
      onClick={refreshNode}
    />
  )
}
