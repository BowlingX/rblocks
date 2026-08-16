'use client'

import { type ReactNode, createContext, use, useMemo } from 'react'

import type { ExternalFieldEntry, NodeExternalData } from '#cms'

import { OwnNodeContextBoundary } from './nested-form-marker.js'

export interface ExternalDataContextValue {
  getFieldEntry: (fieldPath: string) => ExternalFieldEntry | undefined
  refreshField: (fieldPath: string) => void
  staleFields: string[]
  isLoading: boolean
  hasExternalFields: boolean
  refreshNode: () => void
}

export const ExternalDataContext =
  createContext<ExternalDataContextValue | null>(null)

export function useExternalDataContext() {
  return use(ExternalDataContext)
}

export interface ExternalDataProviderProps {
  children: ReactNode
  externalData: NodeExternalData | undefined
  onRefreshField: (fieldPath: string) => void
  staleFields: string[]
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
