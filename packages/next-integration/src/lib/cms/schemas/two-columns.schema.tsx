import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Columns2 } from 'lucide-react'

export const twoColumnsSchema = defineComponent({
  type: 'twoColumns',
  displayLabel: 'Two Columns',
  treeIcon: <Columns2 />,
  props: field.object({
    gap: field.enum({
      label: 'Gap',
      options: ['none', 'small', 'medium', 'large'],
    }),
    leftWidth: field.enum({
      label: 'Left Column Width',
      options: ['1/3', '1/2', '2/3'],
    }),
    verticalAlign: field.enum({
      label: 'Vertical Alignment',
      options: ['top', 'center', 'bottom'],
    }),
    reverseOnMobile: field.boolean({
      label: 'Reverse on Mobile',
    }),
  }),
  slots: {
    left: { label: 'Left Column' },
    right: { label: 'Right Column' },
  },
  defaultValues: () =>
    ({
      gap: 'medium',
      leftWidth: '1/2',
      verticalAlign: 'top',
      reverseOnMobile: false,
    }) as const,
})

export type TwoColumnsProps = PropsOf<typeof twoColumnsSchema>
