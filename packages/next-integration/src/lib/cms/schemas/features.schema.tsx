import { defineComponent, field, type PropsOf } from '@rblocks/core/schema/cms'
import { LayoutGrid } from 'lucide-react'

export const featuresSchema = defineComponent({
  type: 'features',
  treeIcon: <LayoutGrid />,
  props: field.object({
    eyebrow: field.string({ label: 'Eyebrow Text' }),
    title: field.richtext({
      label: 'Title',
      singleBlock: { tag: 'heading' },
      nodeClasses: {
        heading: 'text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl',
      },
    }),
    description: field.richtext({
      label: 'Description',
      singleBlock: { tag: 'paragraph' },
      nodeClasses: {
        paragraph: 'text-lg leading-8 text-gray-600',
      },
    }),
    features: field.array(
      field.object({
        icon: field.enum({
          label: 'Icon',
          options: [
            {
              value: 'sparkles',
              label: 'Sparkles',
            },
            { value: 'bolt', label: 'Bolt' },
            { value: 'shield', label: 'Shield' },
            {
              value: 'chart',
              label: 'Chart',
            },
            { value: 'globe', label: 'Globe' },
            { value: 'heart', label: 'Heart' },
          ],
        }),
        iconColor: field
          .color({
            label: 'Icon Color',
          })
          .optional(),
        title: field.richtext({
          label: 'Feature Title',
          singleBlock: { tag: 'paragraph' },
          nodeClasses: {
            paragraph: 'text-sm',
          },
        }),
        description: field.string({ label: 'Feature Description' }),
      }),
      { label: 'Features' },
    ),
  }),
})

export type FeaturesProps = PropsOf<typeof featuresSchema>
