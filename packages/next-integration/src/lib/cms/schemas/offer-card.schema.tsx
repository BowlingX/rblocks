import { imgproxyTransform, link } from '@rblocks/core/fields'
import {
  defineComponent,
  defineResolverInput,
  field,
  type PropsOf,
} from '@rblocks/core/schema'
import { BadgePercent } from 'lucide-react'

import type { OfferQuote } from '@/lib/mock-api/offers'

import { asset } from '../asset-metadata'
import {
  hotelsLookup,
  perksLookup,
  roomsLookup,
  seasonsLookup,
} from '../lookups/offer.lookups'
import { heading, inline, NO_LINKS, paragraph } from './richtext-defaults'

export const offerInput = defineResolverInput<OfferQuote>()({
  name: 'offerDetails',
  input: field.object(
    {
      hotels: field.lookup(hotelsLookup, { label: 'Hotels', multiple: true }),
      season: field.lookup(seasonsLookup, { label: 'Season' }),
      room: field.lookup(roomsLookup, { label: 'Room category' }),
      perks: field.lookup(perksLookup, { label: 'Perks', multiple: true }),
      discount: field
        .number({ label: 'Discount', unit: '%' })
        .int()
        .min(0)
        .max(90),
    },
    { label: 'Offer' },
  ),
})

const FIVE_HOUSES = ['caldera', 'elounda', 'blue', 'riviera', 'palazzo']

export function offerCardDefaults() {
  return {
    image: null,
    badge: '− 20%',
    scope: inline('ALL FIVE HOUSES'),
    title: heading('Early booking, Summer 2027', 3),
    meta: paragraph(
      'Reserve by 31 October and take a fifth off any suite, any island.',
    ),
    priceLabel: 'from',
    offer: {
      hotels: FIVE_HOUSES,
      season: 'shoulder',
      room: 11,
      perks: ['dining.breakfast'],
      discount: 20,
    },
    priceUnit: '/ night',
    ctaLabel: inline('View →'),
    link: null,
  }
}

export const offerCardSchema = defineComponent({
  type: 'offerCard',
  displayLabel: 'Offer Card',
  category: 'Content',
  treeIcon: <BadgePercent />,
  defaultValues: offerCardDefaults,
  props: field.object({
    image: asset({
      label: 'Image',
      accept: ['image'],
      image: {
        widths: [480, 800, 1200],
        transform: imgproxyTransform().format('webp').quality(80),
      },
    }),
    badge: field.string({ label: 'Badge' }),
    scope: field.richtext({
      label: 'Scope',
      singleBlock: { tag: 'inline' },
      features: NO_LINKS,
    }),
    title: field.richtext({
      label: 'Title',
      singleBlock: { tag: 'heading' },
      features: NO_LINKS,
      nodeClasses: {
        heading: 'font-display text-2xl leading-[1.2] text-navy',
      },
    }),
    meta: field.richtext({
      label: 'Description',
      singleBlock: { tag: 'paragraph' },
      features: NO_LINKS,
      nodeClasses: {
        paragraph: 'text-[13.5px] font-medium leading-[1.6] text-slate-muted',
      },
    }),
    priceLabel: field.string({ label: 'Price label' }),
    offer: field.external(offerInput, { refetch: 'always' }),
    priceUnit: field.string({ label: 'Price unit' }),
    ctaLabel: field.richtext({
      label: 'CTA label',
      singleBlock: { tag: 'inline' },
      features: NO_LINKS,
    }),
    link: link({ label: 'Link' }),
  }),
})

export type OfferCardProps = PropsOf<typeof offerCardSchema>
