import { field } from '@rblocks/core/schema'

export const rates = field.richtext({
  label: 'Rates',
  features: ['bold', 'italic'],
  tables: {},
})
