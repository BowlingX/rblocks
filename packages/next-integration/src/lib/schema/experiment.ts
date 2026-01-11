import { defineComponent, field, PropsOf, cms } from '@/lib/schema/cms'
export const cardSchema = defineComponent({
  type: 'card',

  props: field.object({
    variant: field.enum(['outlined', 'elevated'], { label: 'Variant' }),
    category: field.string({ label: 'Category' }),
    text: field.richtext({ label: 'Text' }),
    padding: field.number({ label: 'Padding' }),
    visible: field.boolean({ label: 'Visible' })
  }),

  slots: {
    header: { label: 'Header' },
    content: { label: 'Content' },
  },
})

export type Props = PropsOf<typeof cardSchema>


const T = ({ slots, category, text }: Props) => {
  return (
    slots.header
  )
}

cms.get(cardSchema.props)
