'use client'

import { ReactNode } from 'react'

import { ExternalDataProvider } from '@rblocks/core/ui/form/json-form'

interface WeatherExampleProps {
  staleFields?: string[]
  children: ReactNode
}

const EMPTY_STALE_FIELDS: string[] = []
const EMPTY_EXTERNAL_DATA = {}
const noop = () => {}

export const WeatherExample = ({
  staleFields = EMPTY_STALE_FIELDS,
  children,
}: WeatherExampleProps) => (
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
