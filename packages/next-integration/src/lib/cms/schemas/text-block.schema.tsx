import { imgproxyTransform } from '@rblocks/core/fields'
import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Text } from 'lucide-react'

import { asset } from '../asset-metadata'
import { blocks, bulletList, heading, paragraph } from './richtext-defaults'
import { paddingProps, paddingSpacing } from './spacing'

// Cells hold paragraphs, and `prose` styles header cells only in a `thead`.
const cell = 'border border-navy/15 px-4 py-2 align-top [&_:is(p,ul,ol)]:my-1'

export const textBlockSchema = defineComponent({
  type: 'textBlock',
  displayLabel: 'Text Block',
  category: 'Content',
  treeIcon: <Text />,
  defaultValues: () => ({
    paddingTop: 72,
    paddingBottom: 72,
    body: blocks(
      heading('A quiet corner of the Aegean', 2),
      paragraph(
        'Every feature the editor offers is available here: headings, lists, quotes, code, tables, alignment, links and assets from the media library.',
      ),
      bulletList(
        'Breakfast until noon, on the terrace',
        'Boat transfers to the neighbouring bays',
        'A cellar of Assyrtiko from the island itself',
      ),
    ),
  }),
  props: field.object({
    ...paddingProps(),
    body: field.richtext({
      label: 'Body',
      // No `features`, `singleBlock` or `accept`: everything the editor offers.
      assets: asset.placement({
        image: {
          widths: [640, 960, 1280],
          transform: imgproxyTransform().format('webp').quality(80),
        },
        overridable: ['copyright'],
        map: ({ customMetadata }) => ({
          caption: customMetadata?.copyright ?? null,
        }),
      }),
      figure: true,
      tables: {},
      // Typography comes from the `prose` wrapper; these it does not know.
      nodeClasses: {
        heading: 'font-display',
        asset: 'overflow-hidden rounded bg-cover bg-no-repeat',
        assetFigure: 'my-8',
        assetCaption: 'mt-2 text-sm text-slate-muted',
        tableHeader: `${cell} bg-linen font-semibold`,
        tableCell: cell,
      },
    }),
  }),
  editor: {
    spacing: paddingSpacing,
  },
})

export type TextBlockProps = PropsOf<typeof textBlockSchema>
