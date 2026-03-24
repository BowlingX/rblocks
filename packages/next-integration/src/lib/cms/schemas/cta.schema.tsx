import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { MousePointerClick } from 'lucide-react'

export const ctaSchema = defineComponent({
  type: 'cta',
  displayLabel: 'Call to Action',
  treeIcon: <MousePointerClick />,
  defaultValues: () => ({
    primaryButtonText: 'Get Started',
    secondaryButtonText: 'Learn More',
  }),
  props: field.object({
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
    primaryButtonText: field.string({ label: 'Primary Button Text' }),
    secondaryButtonText: field.string({ label: 'Secondary Button Text' }),
  }),
})

export type CtaProps = PropsOf<typeof ctaSchema>
