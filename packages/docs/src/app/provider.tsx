'use client'

import type { ReactNode } from 'react'

import { RootProvider, type RootProviderProps } from 'fumadocs-ui/provider/next'

import { StaticSearchDialog } from '@/components/search-dialog'

const search: RootProviderProps['search'] = { SearchDialog: StaticSearchDialog }

export function Provider({ children }: { children: ReactNode }) {
  return <RootProvider search={search}>{children}</RootProvider>
}
