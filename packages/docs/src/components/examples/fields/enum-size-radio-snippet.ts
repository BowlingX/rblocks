import { field } from '@rblocks/core/schema'

export const sizeRadio = field
  .enum({
    label: 'Size',
    description: 'A description',
    widget: 'radio',
    options: [
      { value: 'tiny', label: 'Tiny' },
      { value: 'small', label: 'Small' },
      { value: 'large', label: 'Large' },
    ],
  })
  .default('small')
