'use client'

import { type ReactNode, useMemo } from 'react'

import type { NodeExternalData } from '#cms'

import {
  ExternalDataContext,
  type ExternalDataContextValue,
} from './external-data-context.js'
import { OwnNodeContextBoundary } from './nested-form-marker.js'

export interface ExternalDataProviderProps {
  children: ReactNode
  externalData: NodeExternalData | undefined
  onRefreshField: (fieldPath: string) => void
  staleFields: readonly string[]
  hasExternalFields: boolean
  onRefreshNode: () => void
}

export function ExternalDataProvider({
  children,
  externalData,
  onRefreshField,
  staleFields,
  hasExternalFields,
  onRefreshNode,
}: ExternalDataProviderProps) {
  const isLoading = useMemo(() => {
    if (!externalData) return false
    return Object.values(externalData).some((e) => e.status === 'loading')
  }, [externalData])

  const contextValue: ExternalDataContextValue = useMemo(
    () => ({
      getFieldEntry: (fieldPath: string) => externalData?.[fieldPath],
      refreshField: onRefreshField,
      staleFields,
      isLoading,
      hasExternalFields,
      refreshNode: onRefreshNode,
    }),
    [
      externalData,
      onRefreshField,
      staleFields,
      isLoading,
      hasExternalFields,
      onRefreshNode,
    ],
  )

  return (
    <ExternalDataContext value={contextValue}>
      <OwnNodeContextBoundary>{children}</OwnNodeContextBoundary>
    </ExternalDataContext>
  )
}
