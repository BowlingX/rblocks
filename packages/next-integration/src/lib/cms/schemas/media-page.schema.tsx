import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Images } from 'lucide-react'

import { clockInput } from '../resolvers/clock.input'
import { imageMetaInput } from '../resolvers/image-meta.input'

export const mediaPageSchema = defineComponent({
  type: 'mediaPage',
  displayLabel: 'Media Page',
  treeIcon: <Images />,
  defaultValues: () => ({
    title: 'Media Page',
    cover: {},
    info: {
      clock: {},
    },
    gallery: [],
  }),
  props: field.object({
    title: field.string({ label: 'Title' }),
    cover: field.external(imageMetaInput, { refetch: 'always' }),
    info: field.object({
      clock: field.external(clockInput),
    }),
    gallery: field.array(
      field.object({
        image: field.external(imageMetaInput, { refetch: 'always' }),
      }),
    ),
  }),
})

export type MediaPageProps = PropsOf<typeof mediaPageSchema>
