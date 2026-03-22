'use client'

import { ExternalDataProvider } from '@rblocks/core/ui/form/json-form'
import { ReactNode } from 'react'

interface WeatherExampleProps {
  staleFields?: string[]
  children: ReactNode
}

export const WeatherExample = ({
  staleFields = [],
  children,
}: WeatherExampleProps) => (
  <ExternalDataProvider
    externalData={{}}
    onRefreshField={() => {}}
    staleFields={staleFields}
    hasExternalFields={true}
    onRefreshNode={() => {}}
  >
    {children}
  </ExternalDataProvider>
)
