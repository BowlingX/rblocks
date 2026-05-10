import { field } from '@rblocks/core/schema'

export const subtitle = field
  .string({ label: 'Subtitle', placeholder: 'Enter a subtitle...' })
  .default('This field can be cleared')
  .optional()
