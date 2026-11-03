'use client'

import { createContext, use } from 'react'

import type { SelectionStore } from './selection-store.js'

export const SelectionContext = createContext<SelectionStore | null>(null)

/** The selection of the nearest surface. */
export function useSelection() {
  const store = use(SelectionContext)
  if (!store) throw new Error('useSelection must be used within a surface')
  return store
}
