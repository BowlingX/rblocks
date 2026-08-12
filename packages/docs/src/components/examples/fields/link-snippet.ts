import { link } from '@rblocks/core/fields'

export const buttonLink = link({
  label: 'Button link',
  description: 'Document the button navigates to',
})

export const relatedPages = link({
  multiple: true,
  label: 'Related pages',
})
