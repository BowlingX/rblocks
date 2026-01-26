import { CursorClick01 } from '@untitledui/icons/CursorClick01';
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms';

export const ctaSchema = defineComponent({
  type: 'cta',
  treeIcon: <CursorClick01 />,
  props: field.object({
    title: field.richtext({
      label: 'Title',
      singleBlock: { tag: 'heading' },
      nodeClasses: {
        heading:
          'text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl whitespace-pre-wrap break-words',
      },
    }),
    description: field.richtext({
      label: 'Description',
      singleBlock: { tag: 'paragraph' },
      nodeClasses: {
        paragraph:
          'text-lg leading-8 text-gray-600 whitespace-pre-wrap break-words',
      },
    }),
    primaryButtonText: field.string({ label: 'Primary Button Text' }),
    secondaryButtonText: field.string({ label: 'Secondary Button Text' }),
  }),
});

export type CtaProps = PropsOf<typeof ctaSchema>;
