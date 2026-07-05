import { link } from '@rblocks/core/fields'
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
    primaryButtonLink: link({
      label: 'Primary Button Link',
      description: 'Document the primary button navigates to',
    }),
    secondaryButtonText: field.string({ label: 'Secondary Button Text' }),
    relatedPages: link({
      multiple: true,
      label: 'Related Pages',
      description: 'Documents shown as related links below the buttons',
    }),
  }),
})

export type CtaProps = PropsOf<typeof ctaSchema>
