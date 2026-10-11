import { imgproxyTransform, link } from '@rblocks/core/fields'
import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Image as ImageIcon } from 'lucide-react'

import { asset } from '../asset-metadata'
import { heading, inline, paragraph } from './richtext-defaults'

export function heroDefaults() {
  return {
    image: null,
    eyebrow: inline('BEACH CLUB · PSAROU, MYKONOS'),
    title: heading('Adonis Blue'),
    subtitle: paragraph(
      "Barefoot glamour on the island's most storied beach, where breakfast fades into golden hour.",
    ),
    priceLabel: 'FROM',
    price: inline('€249'),
    priceUnit: '/ night',
    primaryCtaLabel: inline('Book Now'),
    primaryCtaLink: null,
    secondaryCtaLabel: inline('Discover the House'),
    secondaryCtaLink: null,
  }
}

export const heroSchema = defineComponent({
  type: 'hero',
  displayLabel: 'Hero',
  category: 'Sections',
  treeIcon: <ImageIcon />,
  defaultValues: heroDefaults,
  props: field.object({
    image: asset({
      label: 'Background image',
      accept: ['image'],
      image: {
        widths: [768, 1280, 1920, 2560],
        transform: imgproxyTransform().format('webp').quality(80),
      },
      caption: true,
      overridable: ['copyright'],
      map: ({ customMetadata }) => ({
        caption: customMetadata?.copyright ?? null,
        meta: { copyright: customMetadata?.copyright ?? null },
      }),
    }),
    eyebrow: field.richtext({
      label: 'Eyebrow',
      singleBlock: { tag: 'inline' },
    }),
    title: field.richtext({
      label: 'Title',
      singleBlock: { tag: 'heading' },
      nodeClasses: {
        heading:
          'font-display text-[clamp(42px,6vw,82px)] leading-[1.04] text-balance text-sand max-w-[14ch]',
      },
    }),
    subtitle: field.richtext({
      label: 'Subtitle',
      singleBlock: { tag: 'paragraph' },
      nodeClasses: {
        paragraph: 'text-base leading-[1.7] text-sand/85',
      },
    }),
    priceLabel: field.string({ label: 'Price label' }),
    price: field.richtext({ label: 'Price', singleBlock: { tag: 'inline' } }),
    priceUnit: field.string({ label: 'Price unit' }),
    primaryCtaLabel: field.richtext({
      label: 'Primary CTA label',
      singleBlock: { tag: 'inline' },
    }),
    primaryCtaLink: link({ label: 'Primary CTA page' }),
    secondaryCtaLabel: field.richtext({
      label: 'Secondary CTA label',
      singleBlock: { tag: 'inline' },
    }),
    secondaryCtaLink: link({ label: 'Secondary CTA page' }),
  }),
})

export type HeroProps = PropsOf<typeof heroSchema>
