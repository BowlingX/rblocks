import { field } from '@rblocks/core/schema'

export const highlights = field
  .array(
    field.object({
      icon: field.string({ label: 'Icon' }),
      headline: field.string({ label: 'Headline' }),
    }),
    { label: 'Highlights', previewField: 'headline' },
  )
  .default([
    { icon: 'truck', headline: 'Fast delivery' },
    { icon: 'undo', headline: 'Free returns' },
  ])
