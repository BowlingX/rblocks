import type { PropsOf } from '@rblocks/core/schema'

import { link } from '@rblocks/core/fields'
import { defineComponent, field } from '@rblocks/core/schema'

export const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string({ label: 'Content' }),
  }),
  defaultValues: () => ({ content: 'Some text' }),
})

export type TextProps = PropsOf<typeof textSchema>

export const sectionSchema = defineComponent({
  type: 'section',
  props: field.object({
    title: field.string({ label: 'Title' }),
    moreLink: link({ label: 'More link' }),
  }),
  slots: {
    children: { label: 'Content', allowedTypes: [textSchema] },
  },
  defaultSlots: {
    children: [{ type: 'text', props: { content: 'Some text' } }],
  },
  defaultValues: () => ({ title: 'Section' }),
})

export type SectionProps = PropsOf<typeof sectionSchema>
