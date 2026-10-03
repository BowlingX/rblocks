import { field } from '@rblocks/core/schema'
import * as z from 'zod'

export const price = field.discriminatedUnion(
  'custom',
  [
    field.object({
      custom: z.literal(false),
    }),
    field.object({
      custom: z.literal(true),
      amount: field.number({ label: 'Amount' }).min(0),
      currency: field.string({ label: 'Currency' }),
    }),
  ],
  {
    label: 'Price',
    discriminatorLabel: 'Override catalog price',
  },
)
