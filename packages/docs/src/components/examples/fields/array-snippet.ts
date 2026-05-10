import { field } from '@rblocks/core/schema'

export const links = field
  .array(
    field.object({
      label: field.string({ label: 'Label' }),
      url: field.url({ label: 'URL' }),
    }),
    { label: 'Links' },
  )
  .default([{ label: 'Example', url: 'https://example.com' }])
