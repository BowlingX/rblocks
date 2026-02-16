import { Box } from 'lucide-react'
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms'

export const sectionSchema = defineComponent({
  type: 'section',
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
    children: { label: 'Content' },
  },
  defaultValues: () =>
    ({
      background: 'white',
      padding: 'medium',
      maxWidth: 'wide',
    }) as const,
})

export type SectionProps = PropsOf<typeof sectionSchema>
