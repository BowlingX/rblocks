import { defineComponent, field } from '@rblocks/core/schema/cms'
import type { PropsOf } from '@rblocks/core/schema/cms'

export const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string({ label: 'Content' }),
  }),
})

export type TextProps = PropsOf<typeof textSchema>

export const sectionSchema = defineComponent({
  type: 'section',
  props: field.object({
    title: field.string({ label: 'Title' }),
  }),
  slots: {
    children: { label: 'Content' },
  },
})

export type SectionProps = PropsOf<typeof sectionSchema>
