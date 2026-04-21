'use client'

import { useExternalDataContext } from '#ui/form/json-form/theme/external-data-context.jsx'
import { RefreshButton } from '#ui/refresh-button'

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
