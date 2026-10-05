'use client'

import { useMemo } from 'react'

import {
  createLocalLookupTransport,
  createLookupRegistry,
} from '@rblocks/core/cms/lookups'
import {
  defineLookupResolver,
  field,
  flattenLookupTree,
} from '@rblocks/core/schema'
import { LookupProvider } from '@rblocks/core/ui/form/json-form'

import {
  DEMO_IMAGES,
  demoImageDataUrl,
} from '@/components/cms-mock/demo-assets'
import { buildPreviewProps } from '@/components/examples/preview-helper'
import { PreviewCard } from '@/components/mdx/preview-card'

import {
  room,
  roomOptions,
  rooms,
  season,
  seasons,
} from './lookup-modes-snippet'
import { hotel, hotels, shortlist } from './lookup-snippet'

const [santorini, crete, venice] = DEMO_IMAGES.map((image) =>
  demoImageDataUrl(image),
)

const hotelOptions = [
  {
    value: 'caldera',
    label: 'Caldera Suites',
    description: 'Oia, Santorini',
    image: santorini,
  },
  {
    value: 'elounda',
    label: 'Elounda Bay',
    description: 'Elounda, Crete',
    image: crete,
  },
  {
    value: 'palazzo',
    label: 'Palazzo',
    description: 'San Marco, Venice',
    image: venice,
  },
]

function matches(
  option: { label: string; description: string },
  query: string,
) {
  return `${option.label} ${option.description}`
    .toLowerCase()
    .includes(query.toLowerCase())
}

const transport = createLocalLookupTransport(
  createLookupRegistry([
    defineLookupResolver(hotels, {
      search: (query) =>
        Promise.resolve(
          hotelOptions.filter((option) => matches(option, query)),
        ),
      resolve: (values) =>
        Promise.resolve(
          hotelOptions.filter((option) => values.includes(option.value)),
        ),
    }),
    defineLookupResolver(seasons, {
      list: () =>
        Promise.resolve([
          {
            value: 'low',
            label: 'Low season',
            description: 'November to March',
          },
          {
            value: 'high',
            label: 'High season',
            description: 'July and August',
          },
        ]),
    }),
    defineLookupResolver(rooms, {
      list: () =>
        Promise.resolve(
          flattenLookupTree([
            {
              value: 1,
              label: 'Rooms',
              selectable: false,
              children: [{ value: 11, label: 'Sea view' }],
            },
            {
              value: 2,
              label: 'Suites',
              selectable: false,
              children: [
                { value: 21, label: 'Junior suite' },
                { value: 22, label: 'Caldera suite' },
              ],
            },
          ]),
        ),
    }),
  ]),
)

export function HotelLookupExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ hotel, shortlist })),
    [],
  )
  return (
    <LookupProvider transport={transport}>
      <PreviewCard {...form} />
    </LookupProvider>
  )
}

export function LookupModesExample() {
  const form = useMemo(
    () => buildPreviewProps(field.object({ season, room, roomOptions })),
    [],
  )
  return (
    <LookupProvider transport={transport}>
      <PreviewCard {...form} />
    </LookupProvider>
  )
}
