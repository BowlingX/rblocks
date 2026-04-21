// fallow-ignore-file code-duplication
// production schema; json-schema.spec mirrors its shape on purpose

import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Layers } from 'lucide-react'
import { z } from 'zod'

export const showcaseSchema = defineComponent({
  type: 'showcase',
  displayLabel: 'Showcase',
  treeIcon: <Layers />,
  props: field.object({
    heading: field.richtext({
      label: 'Heading',
      singleBlock: { tag: 'heading' },
      nodeClasses: {
        heading: 'text-3xl font-bold tracking-tight text-gray-900',
      },
    }),
    items: field.array(
      field.discriminatedUnion(
        'variant',
        [
          z.object({
            variant: z.literal('text'),
            title: field.string({ label: 'Title' }),
            body: field.richtext({
              label: 'Body',
              singleBlock: { tag: 'paragraph' },
            }),
            style: field.enum({
              label: 'Style',
              options: [
                { value: 'info', label: 'Info' },
                { value: 'warning', label: 'Warning' },
                { value: 'success', label: 'Success' },
              ],
            }),
          }),
          z.object({
            variant: z.literal('image'),
            src: field.string({ label: 'Image URL' }),
            alt: field.string({ label: 'Alt Text' }),
            caption: field.string({ label: 'Caption' }),
          }),
          z.object({
            variant: z.literal('video'),
            url: field.string({ label: 'Video URL' }),
            poster: field.string({ label: 'Poster Image' }),
            autoplay: field.boolean({ label: 'Autoplay' }),
          }),
        ],
        {
          discriminatorLabel: 'Content Type',
          label: 'Content Items',
          optionLabels: {
            text: 'Text Callout',
            image: 'Image Card',
            video: 'Video Embed',
          },
        },
      ),
      { label: 'Items' },
    ),
  }),
})

export type ShowcaseProps = PropsOf<typeof showcaseSchema>
