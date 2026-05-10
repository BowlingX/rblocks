import { field } from '@rblocks/core/schema'

export const optionalSize = field
  .enum({
    label: 'Size',
    placeholder: 'Pick a size',
    options: ['small', 'medium', 'large'],
  })
  .optional()
