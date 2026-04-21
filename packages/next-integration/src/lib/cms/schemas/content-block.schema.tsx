import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Blocks } from 'lucide-react'

import { imageMetaInput } from '../resolvers/image-meta.input'
import { productsInput } from '../resolvers/products.input'

export const contentBlockSchema = defineComponent({
  type: 'contentBlock',
  displayLabel: 'Content Block',
  treeIcon: <Blocks />,
  defaultValues: () => ({
    heading: 'Content Block',
    blocks: [{ text: 'Add your content here', style: 'normal' as const }],
  }),
  props: field.object({
    heading: field.string({ label: 'Heading' }),
    blocks: field.array(
      field.union(
        [
          field.object({
            text: field.string({ label: 'Text' }),
            style: field
              .enum({
                label: 'Style',
                options: [
                  { value: 'normal', label: 'Normal' },
                  { value: 'highlight', label: 'Highlight' },
                  { value: 'muted', label: 'Muted' },
                ],
              })
              .nullish(),
          }),
          field.object({
            image: field.external(imageMetaInput),
            caption: field.string({ label: 'Caption' }).nullish(),
          }),
          field.object({
            product: field.external(productsInput),
          }),
        ],
        {
          label: 'Block Type',
          optionLabels: ['Text', 'Image', 'Product'],
        },
      ),
      { label: 'Content Blocks' },
    ),
  }),
})

export type ContentBlockProps = PropsOf<typeof contentBlockSchema>
