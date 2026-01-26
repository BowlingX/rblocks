import { Lightning01 } from '@untitledui/icons/Lightning01';
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms';

export const heroSchema = defineComponent({
  type: 'hero',
  treeIcon: <Lightning01 />,
  props: field.object({
    headline: field.richtext({
      label: 'Headline',
      singleBlock: { tag: 'heading' },
      nodeClasses: {
        heading:
          'text-5xl md:text-6xl font-bold tracking-tight text-gray-900 whitespace-pre-wrap break-words',
      },
    }),
    subheadline: field.richtext({
      label: 'Subheadline',
      singleBlock: { tag: 'paragraph' },
      nodeClasses: {
        paragraph:
          'text-xl text-gray-600 max-w-2xl whitespace-pre-wrap break-words',
      },
    }),
    primaryButtonText: field.string({ label: 'Primary Button Text' }),
    secondaryButtonText: field.string({ label: 'Secondary Button Text' }),
    imageUrl: field.string({ label: 'Image URL' }),
    imageAlt: field.string({ label: 'Image Alt Text' }),
  }),
});

export type HeroProps = PropsOf<typeof heroSchema>;
