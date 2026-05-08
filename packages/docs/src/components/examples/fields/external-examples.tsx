'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { WeatherExample } from '@/components/examples/external/external-field-example'
import { weatherInput } from '@/components/examples/external/input-examples'
import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

const STALE_WEATHER_TWO = ['weatherTwo']

export function WeatherSimpleExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          weather: field.external(weatherInput),
        }),
      ),
    [],
  )
  return (
    <WeatherExample>
      <PreviewCard {...form} />
    </WeatherExample>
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
    <WeatherExample staleFields={STALE_WEATHER_TWO}>
      <PreviewCard {...form} />
    </WeatherExample>
  )
}
