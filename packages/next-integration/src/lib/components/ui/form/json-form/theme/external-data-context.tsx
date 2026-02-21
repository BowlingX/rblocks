'use client'

import { createContext, type ReactNode, use, useMemo } from 'react'
import type {
  ExternalFieldEntry,
  NodeExternalData,
} from '@/lib/cms/external-data'

export interface ExternalDataContextValue {
  getFieldEntry: (fieldPath: string) => ExternalFieldEntry | undefined
  refreshField: (fieldPath: string) => void
  staleFields: string[]
  isLoading: boolean
  refreshNode: () => void
}

const ExternalDataContext = createContext<ExternalDataContextValue | null>(null)

export function useExternalDataContext() {
  return use(ExternalDataContext)
}

export interface ExternalDataProviderProps {
  children: ReactNode
  externalData: NodeExternalData | undefined
  onRefreshField: (fieldPath: string) => void
  staleFields: string[]
  onRefreshNode: () => void
}

export function ExternalDataProvider({
  children,
  externalData,
  onRefreshField,
  staleFields,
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
      refreshNode: onRefreshNode,
    }),
    [externalData, onRefreshField, staleFields, isLoading, onRefreshNode],
  )

  return (
    <ExternalDataContext value={contextValue}>{children}</ExternalDataContext>
  )
}
