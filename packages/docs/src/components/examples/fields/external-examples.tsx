'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { NoopExternalDataProvider } from '@/components/examples/external/external-field-example'
import {
  weather,
  weatherInput,
} from '@/components/examples/external/input-examples'
import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

const STALE_WEATHER_TWO = ['weatherTwo']

export function WeatherSimpleExample() {
  const form = useMemo(() => buildPreviewProps(field.object({ weather })), [])
  return (
    <NoopExternalDataProvider>
      <PreviewCard {...form} />
    </NoopExternalDataProvider>
  )
}

export function WeatherStaleExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          weatherTwo: field.external(weatherInput),
        }),
      ),
    [],
  )
  return (
    <NoopExternalDataProvider staleFields={STALE_WEATHER_TWO}>
      <PreviewCard {...form} />
    </NoopExternalDataProvider>
  )
}
