import { field } from '@rblocks/core/schema'

export const body = field.richtext({
  label: 'Body',
  features: ['bold', 'italic', 'link'],
  assets: { accept: ['image'] },
})
