import { imgproxyTransform, link } from '@rblocks/core/fields'
import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { BadgePercent } from 'lucide-react'

import { asset } from '../asset-metadata'
import { heading, inline, paragraph } from './richtext-defaults'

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
    price: inline('€143'),
    priceUnit: '/ night',
    ctaLabel: inline('View →'),
    link: null,
  }
}

export const offerCardSchema = defineComponent({
  type: 'offerCard',
  displayLabel: 'Offer Card',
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
    scope: field.richtext({ label: 'Scope', singleBlock: { tag: 'inline' } }),
    title: field.richtext({
      label: 'Title',
      singleBlock: { tag: 'heading' },
      nodeClasses: {
        heading: 'font-display text-2xl leading-[1.2] text-navy',
      },
    }),
    meta: field.richtext({
      label: 'Description',
      singleBlock: { tag: 'paragraph' },
      nodeClasses: {
        paragraph: 'text-[13.5px] font-medium leading-[1.6] text-slate-muted',
      },
    }),
    priceLabel: field.string({ label: 'Price label' }),
    price: field.richtext({ label: 'Price', singleBlock: { tag: 'inline' } }),
    priceUnit: field.string({ label: 'Price unit' }),
    ctaLabel: field.richtext({
      label: 'CTA label',
      singleBlock: { tag: 'inline' },
    }),
    link: link({ label: 'Link' }),
  }),
})

export type OfferCardProps = PropsOf<typeof offerCardSchema>
