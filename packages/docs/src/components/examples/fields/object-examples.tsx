'use client'

import { useMemo } from 'react'

import { field } from '@rblocks/core/schema'

import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

export function AddressObjectExample() {
  const form = useMemo(
    () =>
      buildPreviewProps(
        field.object({
          street: field.string({ label: 'Street' }),
          city: field.string({ label: 'City' }),
          zip: field.string({ label: 'ZIP Code' }),
          coordinates: field.object(
            {
              lat: field.number({ label: 'Latitude' }),
              lng: field.number({ label: 'Longitude' }),
            },
            { label: 'Coordinates', description: 'This is a description' },
          ),
        }),
      ),
    [],
  )
  return <PreviewCard {...form} />
}
