import { imgproxyTransform } from '@rblocks/core/fields'
import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Text } from 'lucide-react'

import { blocks, bulletList, heading, paragraph } from './richtext-defaults'

export const textBlockSchema = defineComponent({
  type: 'textBlock',
  displayLabel: 'Text Block',
  treeIcon: <Text />,
  defaultValues: () => ({
    paddingTop: 72,
    paddingBottom: 72,
    body: blocks(
      heading('A quiet corner of the Aegean', 2),
      paragraph(
        'Every feature the editor offers is available here: headings, lists, quotes, code, alignment, links and assets from the media library.',
      ),
      bulletList(
        'Breakfast until noon, on the terrace',
        'Boat transfers to the neighbouring bays',
        'A cellar of Assyrtiko from the island itself',
      ),
    ),
  }),
  props: field.object({
    paddingTop: field
      .number({ label: 'Padding top', unit: 'px' })
      .min(0)
      .max(240)
      .multipleOf(4),
    paddingBottom: field
      .number({ label: 'Padding bottom', unit: 'px' })
      .min(0)
      .max(240)
      .multipleOf(4),
    body: field.richtext({
      label: 'Body',
      // No `features`, `singleBlock` or `accept`: everything the editor offers.
      assets: {
        image: {
          widths: [640, 960, 1280],
          transform: imgproxyTransform().format('webp').quality(80),
        },
      },
      // Typography comes from the `prose` wrapper; these it does not know.
      nodeClasses: {
        heading: 'font-display',
        asset: 'my-8 overflow-hidden rounded bg-cover bg-no-repeat',
      },
    }),
  }),
  editor: {
    spacing: [
      { field: 'paddingTop', side: 'top' },
      { field: 'paddingBottom', side: 'bottom' },
    ],
  },
})

export type TextBlockProps = PropsOf<typeof textBlockSchema>
