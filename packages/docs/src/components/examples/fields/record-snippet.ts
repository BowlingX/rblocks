import { field } from '@rblocks/core/schema'

export const utm = field
  .record(field.string(), { label: 'UTM parameters' })
  .default({ utm_source: 'newsletter', utm_medium: 'email' })
