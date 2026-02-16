import { Rows3 } from 'lucide-react'
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms'

export const stackSchema = defineComponent({
  type: 'stack',
  treeIcon: <Rows3 />,
  props: field.object({
    gap: field.number({ label: 'Gap' }),
    direction: field.enum({
      label: 'Direction',
      options: ['vertical', 'horizontal'],
    }),
  }),
  slots: {
    children: { label: 'Children' },
  },
})

export type StackProps = PropsOf<typeof stackSchema>
