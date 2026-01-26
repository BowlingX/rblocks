import { Image01 } from '@untitledui/icons/Image01';
import { defineComponent, field, type PropsOf } from '@/lib/schema/cms';

export const imageSectionSchema = defineComponent({
  type: 'imageSection',
  treeIcon: <Image01 />,
  props: field.object({
    imageUrl: field.string({ label: 'Image URL' }),
    alt: field.string({ label: 'Alt Text' }),
    caption: field.richtext({
      label: 'Caption',
      singleBlock: { tag: 'paragraph' },
      nodeClasses: {
        paragraph: 'text-sm text-gray-500 whitespace-pre-wrap break-words',
      },
    }),
    fullWidth: field.boolean({ label: 'Full Width' }),
  }),
});

export type ImageSectionProps = PropsOf<typeof imageSectionSchema>;
