import { asset } from '@rblocks/core/fields'
import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'

import { buttonSchema } from './button'

export const heroSchema = defineComponent({
  type: 'hero',
  props: field.object({
    title: field.string({ label: 'Title' }),
    subtitle: field.string({ label: 'Subtitle' }).optional(),
    background: asset({ label: 'Background', accept: ['image'] }),
  }),
  slots: {
    actions: { label: 'Actions', allowedTypes: [buttonSchema] },
  },
})

type HeroProps = PropsOf<typeof heroSchema>
//   ^?

export function Hero({ title, subtitle, background, slots }: HeroProps) {
  return (
    <section className="hero">
      <img src={background?.data?.src ?? undefined} alt="" />
      <h2>{title}</h2>
      <p>{subtitle}</p>
      <div>{slots.actions}</div>
    </section>
  )
}
