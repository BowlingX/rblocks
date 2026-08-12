import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { ChevronsDownUp, ChevronsUpDown, Star } from 'lucide-react'

const DEFAULT_TITLE = 'Shipping details'

export const panelSchema = defineComponent({
  type: 'panel',
  displayLabel: 'Panel',
  defaultValues: () => ({
    title: DEFAULT_TITLE,
    body: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Orders ship within two business days. Express delivery arrives the next morning.',
            },
          ],
        },
      ],
    },
    open: true,
    highlighted: false,
  }),
  props: field.object({
    title: field.string({ label: 'Title' }),
    body: field.richtext({ label: 'Body' }),
    open: field.boolean({ label: 'Open' }),
    highlighted: field.boolean({ label: 'Highlighted' }),
  }),
  editor: {
    actions: [
      {
        id: 'toggle-open',
        label: 'Toggle panel',
        icon: ({ open }) => (open ? <ChevronsDownUp /> : <ChevronsUpDown />),
        run: ({ props }) => {
          props.open = !props.open
        },
      },
      {
        id: 'toggle-highlight',
        label: 'Toggle highlight',
        icon: <Star />,
        run: ({ props }) => {
          props.highlighted = !props.highlighted
        },
      },
      {
        id: 'reset-title',
        label: 'Reset title',
        run: ({ props }) => {
          props.title = DEFAULT_TITLE
        },
        disabled: (props) => props.title === DEFAULT_TITLE,
      },
    ],
  },
})

export type PanelProps = PropsOf<typeof panelSchema>
