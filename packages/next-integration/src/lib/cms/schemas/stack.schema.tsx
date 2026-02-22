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
  defaultValues: () => ({ gap: 16, direction: 'vertical' as const }),
  slots: {
    children: { label: 'Children' },
  },
  defaultSlots: {
    children: [
      {
        type: 'section',
        props: { background: 'white', padding: 'medium', maxWidth: 'wide' },
      },
    ],
  },
})

export type StackProps = PropsOf<typeof stackSchema>
