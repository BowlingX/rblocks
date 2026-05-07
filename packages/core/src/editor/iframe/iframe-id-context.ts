'use client'

import { createContext, useContext } from 'react'

const IframeIdContext = createContext<string | null>(null)

export const IframeIdProvider = IframeIdContext.Provider

export function useIframeId(): string | null {
  return useContext(IframeIdContext)
}
