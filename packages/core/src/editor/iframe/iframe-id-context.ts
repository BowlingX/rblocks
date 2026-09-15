'use client'

import { createContext, use } from 'react'

const IframeIdContext = createContext<string | null>(null)

export const IframeIdProvider = IframeIdContext

export function useIframeId() {
  return use(IframeIdContext)
}
