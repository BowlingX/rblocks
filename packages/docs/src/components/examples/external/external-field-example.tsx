'use client'

import { ReactNode } from 'react'

import { ExternalDataProvider } from '@rblocks/core/ui/form/json-form'

interface NoopExternalDataProviderProps {
  staleFields?: string[]
  children: ReactNode
}

const EMPTY_STALE_FIELDS: string[] = []
const EMPTY_EXTERNAL_DATA = {}
const noop = () => {}

export const NoopExternalDataProvider = ({
  staleFields = EMPTY_STALE_FIELDS,
  children,
}: NoopExternalDataProviderProps) => (
  <ExternalDataProvider
    externalData={EMPTY_EXTERNAL_DATA}
    onRefreshField={noop}
    staleFields={staleFields}
    hasExternalFields={true}
    onRefreshNode={noop}
  >
    {children}
  </ExternalDataProvider>
)
