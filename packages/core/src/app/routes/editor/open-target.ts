'use client'

import { createContext, use } from 'react'

import type { DocumentTarget } from './workspace-path.js'

export const OpenTargetContext = createContext<DocumentTarget | null>(null)

/** The target open in the editor; it trails the URL until a newly opened target has loaded. */
export function useOpenTarget() {
  return use(OpenTargetContext)
}
