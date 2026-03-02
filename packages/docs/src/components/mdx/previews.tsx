'use client'

import { field } from '@rblocks/core/schema/cms'
import { z } from 'zod'
import { createPreview } from './create-preview'
import { SchemaPreview } from './field-preview'

export function ObjectPreview() {
  return (
    <SchemaPreview
      {...createPreview(
        field.object({
          street: field.string({ label: 'Street' }),
          city: field.string({ label: 'City' }),
          zip: field.string({ label: 'ZIP Code' }),
          coordinates: field.object(
            {
              lat: field.number({ label: 'Latitude' }),
              lng: field.number({ label: 'Longitude' }),
            },
            { label: 'Coordinates', widget: 'collapsed' },
          ),
        }),
      )}
    />
  )
}

export function ArrayPreview() {
  return (
    <SchemaPreview
      {...createPreview(
        field.object({
          links: field.array(
            field.object({
              label: field.string({ label: 'Label' }),
              url: field.string({ label: 'URL' }),
            }),
            { label: 'Links', minItems: 1, maxItems: 5 },
          ),
        }),
      )}
    />
  )
}

export function DiscriminatedUnionPreview() {
  return (
    <SchemaPreview
      {...createPreview(
        field.object({
          media: field.discriminatedUnion(
            'type',
            [
              field.object({
                type: z.literal('image'),
                src: field.string({ label: 'Image URL' }),
                alt: field.string({ label: 'Alt Text' }),
              }),
              field.object({
                type: z.literal('video'),
                src: field.string({ label: 'Video URL' }),
                autoplay: field.boolean({ label: 'Autoplay' }),
              }),
            ],
            {
              label: 'Media',
              discriminatorLabel: 'Media Type',
              optionLabels: { image: 'Image', video: 'Video' },
            },
          ),
        }),
      )}
    />
  )
}

export function ExternalPreview() {
  return (
    <SchemaPreview
      {...createPreview(
        field.object({
          city: field.string({ label: 'City' }),
        }),
      )}
    />
  )
}
