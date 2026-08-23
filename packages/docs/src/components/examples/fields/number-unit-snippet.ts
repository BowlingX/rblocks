import { field } from '@rblocks/core/schema'

export const width = field
  .number({ label: 'Width', unit: 'px' })
  .min(0)
  .max(3840)
