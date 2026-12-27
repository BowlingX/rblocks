import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'

export const buttonSchema = defineComponent({
  type: 'button',
  props: field.object({
    label: field.string({ label: 'Label' }),
  }),
})

export function Button({ label }: PropsOf<typeof buttonSchema>) {
  return (
    <button type="button" className="button">
      {label}
    </button>
  )
}
