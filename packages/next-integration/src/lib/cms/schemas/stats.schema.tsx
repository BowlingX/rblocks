import { defineComponent, field, type PropsOf } from '@rblocks/core/schema/cms'
import { BarChart3 } from 'lucide-react'

export const statsSchema = defineComponent({
  type: 'stats',
  treeIcon: <BarChart3 />,
  props: field.object({
    eyebrow: field.string({ label: 'Eyebrow Text' }),
    title: field.richtext({
      label: 'Title',
      singleBlock: { tag: 'heading' },
      nodeClasses: {
        heading: 'text-3xl font-bold tracking-tight text-white sm:text-4xl',
      },
    }),
    description: field.richtext({
      label: 'Description',
      singleBlock: { tag: 'paragraph' },
      nodeClasses: {
        paragraph: 'text-lg leading-8 text-gray-300',
      },
    }),
    stats: field.array(
      field.object({
        value: field.string({ label: 'Value' }),
        label: field.string({ label: 'Label' }),
      }),
      { label: 'Stats' },
    ),
  }),
})

export type StatsProps = PropsOf<typeof statsSchema>
