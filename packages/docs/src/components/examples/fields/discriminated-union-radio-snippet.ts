import { field } from '@rblocks/core/schema'
import * as z from 'zod'

export const cta = field.discriminatedUnion(
  'target',
  [
    field.object({
      target: z.literal('page'),
      slug: field.string({ label: 'Page slug' }),
    }),
    field.object({
      target: z.literal('external'),
      url: field.string({ label: 'URL' }),
    }),
  ],
  {
    label: 'Call to action',
    discriminatorLabel: 'Target',
    discriminatorWidget: 'radio',
    optionLabels: { page: 'Page', external: 'External' },
  },
)
