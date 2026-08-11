import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'

export const quoteCardSchema = defineComponent({
  type: 'quoteCard',
  displayLabel: 'Quote card',
  defaultValues: () => ({
    quote: 'The canvas feels like the page because it is the page.',
    attribution: 'A happy editor',
    marginLeft: 64,
    marginRight: 64,
  }),
  props: field.object({
    quote: field.string({ label: 'Quote' }),
    attribution: field.string({ label: 'Attribution' }),
    marginLeft: field
      .number({ label: 'Margin left' })
      .min(0)
      .max(200)
      .multipleOf(8),
    marginRight: field
      .number({ label: 'Margin right' })
      .min(0)
      .max(200)
      .multipleOf(8),
  }),
  editor: {
    spacing: [
      { field: 'marginLeft', side: 'left', placement: 'outside' },
      { field: 'marginRight', side: 'right', placement: 'outside' },
    ],
  },
})

export type QuoteCardProps = PropsOf<typeof quoteCardSchema>
