import { field } from '@rblocks/core/schema'

export const checkoutSteps = field
  .array(
    field.object({
      title: field.string({ label: 'Title' }),
    }),
    { label: 'Checkout steps', orderable: false },
  )
  .default([{ title: 'Cart' }, { title: 'Shipping' }, { title: 'Payment' }])
