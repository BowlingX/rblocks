import { field } from '@rblocks/core/schema'
import * as z from 'zod'

export const media = field.discriminatedUnion(
  'type',
  [
    field.object({
      type: z.literal('image'),
      src: field.string({ label: 'Image URL' }),
      alt: field.string({ label: 'Alt Text' }),
    }),
    field.object({
      type: z.literal('video'),
      src: field.string({ label: 'Video URL' }),
      autoplay: field.boolean({ label: 'Autoplay' }),
    }),
  ],
  {
    label: 'Media',
    discriminatorLabel: 'Media Type',
    optionLabels: { image: 'Image', video: 'Video' },
  },
)
