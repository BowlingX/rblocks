import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Zap } from 'lucide-react'

export const heroSchema = defineComponent({
  type: 'hero',
  displayLabel: 'Hero',
  treeIcon: <Zap />,
  defaultValues: () => ({
    headline: {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: 'Your Headline Here' }],
        },
      ],
    },
    subheadline: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'A brief description of your product or service.',
            },
          ],
        },
      ],
    },
    primaryButtonText: {
      type: 'doc',
      content: [
        {
          type: 'inlineSpan',
          content: [{ type: 'text', text: 'Get Started' }],
        },
      ],
    },
    secondaryButtonText: 'Watch Demo',
    imageUrl:
      'https://images.unsplash.com/photo-1551434678-e076c223a692?w=800&q=80',
    imageAlt: 'Team collaborating on a project',
  }),
  props: field.object({
    headline: field.richtext({
      label: 'Headline',
      description: 'The main headline for the hero section',
      singleBlock: { tag: 'heading' },
      nodeClasses: {
        heading: 'text-5xl md:text-6xl font-bold tracking-tight text-gray-900',
      },
    }),
    subheadline: field.richtext({
      label: 'Subheadline',
      singleBlock: { tag: 'paragraph' },
      nodeClasses: {
        paragraph: 'text-xl text-gray-600 max-w-2xl',
      },
    }),
    primaryButtonText: field.richtext({
      label: 'Primary Button Text',
      singleBlock: { tag: 'inline' },
    }),
    secondaryButtonText: field.string({ label: 'Secondary Button Text' }),
    imageUrl: field.string({ label: 'Image URL' }),
    imageAlt: field.string({ label: 'Image Alt Text' }),
  }),
})

export type HeroProps = PropsOf<typeof heroSchema>
