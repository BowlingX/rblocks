import { Grid01 } from '@untitledui/icons/Grid01';
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms';

export const featuresSchema = defineComponent({
  type: 'features',
  treeIcon: <Grid01 />,
  props: field.object({
    eyebrow: field.string({ label: 'Eyebrow Text' }),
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
    features: field.array(
      field.object({
        icon: field.enum(
          ['sparkles', 'bolt', 'shield', 'chart', 'globe', 'heart'] as const,
          { label: 'Icon' },
        ),
        title: field.richtext({
          label: 'Feature Title',
          singleBlock: { tag: 'paragraph' },
          nodeClasses: {
            paragraph: 'text-sm whitespace-pre-wrap break-words',
          },
        }),
        description: field.string({ label: 'Feature Description' }),
      }),
      { label: 'Features' },
    ),
  }),
});

export type FeaturesProps = PropsOf<typeof featuresSchema>;
