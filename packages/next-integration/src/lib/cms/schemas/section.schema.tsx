import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Box } from 'lucide-react'

import { twoColumnsSchema } from './two-columns.schema'

export const sectionSchema = defineComponent({
  type: 'section',
  displayLabel: 'Section',
  treeIcon: <Box />,
  props: field.object({
    background: field.enum({
      label: 'Background',
      options: ['white', 'gray', 'dark'],
    }),
    padding: field.enum({
      label: 'Padding',
      options: ['none', 'small', 'medium', 'large'],
    }),
    maxWidth: field.enum({
      label: 'Max Width',
      options: ['narrow', 'medium', 'wide', 'full'],
    }),
  }),
  slots: {
    children: {
      label: 'Content',
      allowedTypes: [twoColumnsSchema],
    },
  },
  defaultValues: () =>
    ({
      background: 'white',
      padding: 'medium',
      maxWidth: 'wide',
    }) as const,
})

export type SectionProps = PropsOf<typeof sectionSchema>
