import { link } from '@rblocks/core/fields'
import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Tags } from 'lucide-react'

import { offerCardDefaults, offerCardSchema } from './offer-card.schema'
import { heading, inline, NO_LINKS, paragraph } from './richtext-defaults'
import { paddingProps, paddingSpacing } from './spacing'

const base = offerCardDefaults()

function offerCard(overrides: Partial<ReturnType<typeof offerCardDefaults>>) {
  return { type: 'offerCard' as const, props: { ...base, ...overrides } }
}

export const offersStripSchema = defineComponent({
  type: 'offersStrip',
  displayLabel: 'Offers Strip',
  category: 'Sections',
  treeIcon: <Tags />,
  slots: {
    offers: { label: 'Offers', allowedTypes: [offerCardSchema] },
  },
  defaultSlots: {
    offers: [
      offerCard({}),
      offerCard({
        badge: '7 = 5',
        scope: inline('CRETE & CORFU'),
        title: heading('September, slowly', 3),
        meta: paragraph(
          'Seven nights for the price of five, when the sea is warmest and the crowds are gone.',
        ),
        offer: {
          hotels: ['elounda', 'chania', 'corfu'],
          season: 'shoulder',
          room: 12,
          perks: ['dining.half-board', 'stay.transfer'],
          discount: 0,
        },
      }),
      offerCard({
        badge: 'UPGRADE',
        scope: inline('SANTORINI & MYKONOS'),
        title: heading('Suite nights', 3),
        meta: paragraph(
          'Complimentary category upgrade, champagne on arrival and 2 pm checkout.',
        ),
        offer: {
          hotels: ['caldera', 'blue'],
          season: 'low',
          room: 21,
          perks: ['dining.champagne', 'stay.late-checkout'],
          discount: 0,
        },
      }),
    ],
  },
  defaultValues: () => ({
    paddingTop: 88,
    paddingBottom: 88,
    eyebrow: inline('FOR A LIMITED TIME'),
    title: heading('Current offers', 2),
    ctaLabel: inline('All offers →'),
    ctaLink: null,
  }),
  props: field.object({
    ...paddingProps(),
    eyebrow: field.richtext({
      label: 'Eyebrow',
      singleBlock: { tag: 'inline' },
    }),
    title: field.richtext({
      label: 'Title',
      singleBlock: { tag: 'heading' },
      nodeClasses: {
        heading:
          'font-display text-[clamp(30px,3.4vw,46px)] leading-[1.1] text-balance text-navy',
      },
    }),
    ctaLabel: field.richtext({
      label: 'CTA label',
      singleBlock: { tag: 'inline' },
      features: NO_LINKS,
    }),
    ctaLink: link({ label: 'CTA page' }),
  }),
  editor: {
    spacing: paddingSpacing,
  },
})

export type OffersStripProps = PropsOf<typeof offersStripSchema>
