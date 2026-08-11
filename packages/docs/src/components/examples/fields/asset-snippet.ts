import { asset } from '@rblocks/core/fields'

export const heroImage = asset({
  label: 'Hero image',
  accept: ['image'],
})

export const gallery = asset({
  multiple: true,
  label: 'Gallery',
  maxItems: 3,
})
