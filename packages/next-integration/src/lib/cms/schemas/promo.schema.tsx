import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Megaphone } from 'lucide-react'
import { z } from 'zod'

import { productsInput } from '../resolvers/products.input'

export const promoSchema = defineComponent({
  type: 'promo',
  displayLabel: 'Promo',
  treeIcon: <Megaphone />,
  defaultValues: () => ({
    heading: 'Promo',
    content: {
      kind: 'text' as const,
      text: 'Your promotion text here.',
      linkUrl: '',
      linkLabel: '',
    },
  }),
  props: field.object({
    heading: field.string({ label: 'Heading' }),
    content: field.discriminatedUnion(
      'kind',
      [
        z.object({
          kind: z.literal('text'),
          text: field.string({ label: 'Text' }),
          linkUrl: field.string({ label: 'Link URL' }),
          linkLabel: field.string({ label: 'Link Label' }),
        }),
        z.object({
          kind: z.literal('product'),
          product: field.external(productsInput),
        }),
      ],
      {
        discriminatorLabel: 'Promo Type',
        optionLabels: {
          text: 'Text Promo',
          product: 'Featured Product',
        },
      },
    ),
  }),
})

export type PromoProps = PropsOf<typeof promoSchema>
