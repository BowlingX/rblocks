import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Image } from 'lucide-react'

export const imageSectionSchema = defineComponent({
  type: 'imageSection',
  displayLabel: 'Image Section',
  treeIcon: <Image />,
  defaultValues: () => ({
    imageUrl: '',
    alt: '',
  }),
  props: field.object({
    imageUrl: field.string({ label: 'Image URL' }),
    alt: field.string({ label: 'Alt Text' }),
    caption: field.richtext({
      label: 'Caption',
      singleBlock: { tag: 'paragraph' },
      nodeClasses: {
        paragraph: 'text-sm text-gray-500',
      },
    }),
    fullWidth: field.boolean({ label: 'Full Width' }),
  }),
})

export type ImageSectionProps = PropsOf<typeof imageSectionSchema>
