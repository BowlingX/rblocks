'use client'

import { RefreshButton } from '@/lib/components/ui/refresh-button/refresh-button'
import { useExternalDataContext } from '../external-data-context'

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
