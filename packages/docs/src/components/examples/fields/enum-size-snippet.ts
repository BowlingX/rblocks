import { field } from '@rblocks/core/schema'

export const size = field.enum({
  label: 'Size',
  options: ['small', 'medium', 'large'],
})
