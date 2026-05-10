import { field } from '@rblocks/core/schema'

export const opacity = field
  .number({ label: 'Opacity', placeholder: 'Enter a number' })
  .min(0)
  .max(1)
  .multipleOf(0.1)
