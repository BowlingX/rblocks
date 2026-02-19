'use client'

import { createContext, type ReactNode, use, useMemo } from 'react'
import type {
  ExternalFieldEntry,
  NodeExternalData,
} from '@/lib/cms/external-data'

export interface ExternalDataContextValue {
  getFieldEntry: (fieldPath: string) => ExternalFieldEntry | undefined
  refreshField: (fieldPath: string) => void
  isFieldStale: (fieldPath: string) => boolean
}

const ExternalDataContext = createContext<ExternalDataContextValue | null>(null)

export function useExternalDataContext() {
  return use(ExternalDataContext)
}

export interface ExternalDataProviderProps {
  children: ReactNode
  externalData: NodeExternalData | undefined
  onRefreshField: (fieldPath: string) => void
  isFieldStale: (fieldPath: string) => boolean
}

export function ExternalDataProvider({
  children,
  externalData,
  onRefreshField,
  isFieldStale,
}: ExternalDataProviderProps) {
  const contextValue: ExternalDataContextValue = useMemo(
    () => ({
      getFieldEntry: (fieldPath: string) => externalData?.[fieldPath],
      refreshField: onRefreshField,
      isFieldStale,
    }),
    [externalData, onRefreshField, isFieldStale],
  )

  return (
    <ExternalDataContext value={contextValue}>{children}</ExternalDataContext>
  )
}
