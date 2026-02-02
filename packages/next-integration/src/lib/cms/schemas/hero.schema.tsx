import { Lightning01 } from '@untitledui/icons/Lightning01';
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms';

export const heroSchema = defineComponent({
  type: 'hero',
  treeIcon: <Lightning01 />,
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
});

export type HeroProps = PropsOf<typeof heroSchema>;
