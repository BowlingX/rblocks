import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'

export const spacedTextSchema = defineComponent({
  type: 'spacedText',
  displayLabel: 'Text section',
  defaultValues: () => ({
    title: 'Everything in one place',
    text: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Drag the handles on the top and bottom edges to adjust the padding.',
            },
          ],
        },
      ],
    },
    paddingTop: 48,
    paddingBottom: 48,
  }),
  props: field.object({
    title: field.string({ label: 'Title' }),
    text: field.richtext({ label: 'Text' }),
    paddingTop: field
      .number({ label: 'Padding top' })
      .min(0)
      .max(160)
      .multipleOf(8),
    paddingBottom: field
      .number({ label: 'Padding bottom' })
      .min(0)
      .max(160)
      .multipleOf(8),
  }),
  editor: {
    spacing: [
      { field: 'paddingTop', side: 'top' },
      {
        field: 'paddingBottom',
        side: 'bottom',
        format: (value) => `Bottom padding: ${value}px`,
      },
    ],
  },
})

export type SpacedTextProps = PropsOf<typeof spacedTextSchema>
