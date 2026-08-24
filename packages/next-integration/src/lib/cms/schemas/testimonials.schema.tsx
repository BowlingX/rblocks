import {
  defineComponent,
  defineResolverInput,
  field,
  type PropsOf,
} from '@rblocks/core/schema'
import { Quote } from 'lucide-react'

import { heading, inline } from './richtext-defaults'

export interface Testimonial {
  id: string
  quote: string
  who: string
  stay: string
}

export const testimonialsInput = defineResolverInput<Testimonial[]>()({
  name: 'testimonials',
  input: field.object(
    {
      count: field
        .number({ label: 'Number of testimonials' })
        .int()
        .min(1)
        .max(6),
    },
    { label: 'Testimonials' },
  ),
})

export const testimonialsSchema = defineComponent({
  type: 'testimonials',
  displayLabel: 'Testimonials',
  treeIcon: <Quote />,
  defaultValues: () => ({
    paddingTop: 96,
    paddingBottom: 96,
    eyebrow: inline('GUEST VOICES'),
    title: heading('Kept promises, in their words', 2),
    rating: inline('4.9 / 5 from 2,314 verified stays'),
    testimonials: { count: 3 },
  }),
  props: field.object({
    paddingTop: field
      .number({ label: 'Padding top', unit: 'px' })
      .min(0)
      .max(240)
      .multipleOf(4),
    paddingBottom: field
      .number({ label: 'Padding bottom', unit: 'px' })
      .min(0)
      .max(240)
      .multipleOf(4),
    eyebrow: field.richtext({
      label: 'Eyebrow',
      singleBlock: { tag: 'inline' },
    }),
    title: field.richtext({
      label: 'Title',
      singleBlock: { tag: 'heading' },
      nodeClasses: {
        heading:
          'font-display text-[clamp(30px,3.6vw,48px)] leading-[1.12] text-balance text-sand',
      },
    }),
    rating: field.richtext({
      label: 'Rating caption',
      singleBlock: { tag: 'inline' },
    }),
    testimonials: field.external(testimonialsInput),
  }),
  editor: {
    spacing: [
      { field: 'paddingTop', side: 'top' },
      { field: 'paddingBottom', side: 'bottom' },
    ],
  },
})

export type TestimonialsProps = PropsOf<typeof testimonialsSchema>
