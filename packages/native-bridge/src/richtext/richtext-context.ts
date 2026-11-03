'use client'

import { createContext, use } from 'react'

import type { RichtextStore } from './richtext-store.js'

export const RichtextContext = createContext<RichtextStore | null>(null)

/** The inline richtext editing of the nearest surface. */
export function useRichtext() {
  const store = use(RichtextContext)
  if (!store) throw new Error('useRichtext must be used within a surface')
  return store
}
