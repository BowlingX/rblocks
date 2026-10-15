import { createContext, use } from 'react'

import type { ExternalFieldEntry } from '#cms'

export interface ExternalDataContextValue {
  getFieldEntry: (fieldPath: string) => ExternalFieldEntry | undefined
  refreshField: (fieldPath: string) => void
  staleFields: readonly string[]
  isLoading: boolean
  hasExternalFields: boolean
  refreshNode: () => void
}

export const ExternalDataContext =
  createContext<ExternalDataContextValue | null>(null)

export function useExternalDataContext() {
  return use(ExternalDataContext)
}
