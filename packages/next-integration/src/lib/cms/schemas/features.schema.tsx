import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { LayoutGrid } from 'lucide-react'

export const featuresSchema = defineComponent({
  type: 'features',
  displayLabel: 'Features',
  treeIcon: <LayoutGrid />,
  defaultValues: () => ({
    eyebrow: 'Everything you need',
    title: {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [
            { type: 'text', text: 'Powerful features for modern teams' },
          ],
        },
      ],
    },
    description: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Our platform provides all the tools you need to create, collaborate, and publish.',
            },
          ],
        },
      ],
    },
    features: [
      {
        icon: 'bolt' as const,
        title: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Lightning Fast' }],
            },
          ],
        },
        description: 'Built for speed with real-time collaboration.',
      },
      {
        icon: 'sparkles' as const,
        title: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'AI Powered' }],
            },
          ],
        },
        description: 'Smart suggestions help you write better content.',
      },
      {
        icon: 'shield' as const,
        title: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Enterprise Security' }],
            },
          ],
        },
        description: 'Bank-grade encryption keeps your data safe.',
      },
    ],
  }),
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
