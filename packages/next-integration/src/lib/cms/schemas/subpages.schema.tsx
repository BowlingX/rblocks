import { documentQuery } from '@rblocks/core/fields'
import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { ListTree } from 'lucide-react'

import { pageMeta } from '../document-types/page.meta'
import { heading } from './richtext-defaults'
import { paddingProps, paddingSpacing } from './spacing'

/** The pages directly below a page editors pick, or the top-level pages; blocks do not know the page they render in. */
export const subpagesSchema = defineComponent({
  type: 'subpages',
  displayLabel: 'Subpages',
  category: 'Sections',
  treeIcon: <ListTree />,
  defaultValues: () => ({
    paddingTop: 72,
    paddingBottom: 72,
    title: heading('In this section', 2),
    pages: {},
  }),
  props: field.object({
    ...paddingProps(),
    title: field.richtext({
      label: 'Title',
      singleBlock: { tag: 'heading' },
      nodeClasses: {
        heading: 'font-display text-[clamp(26px,3vw,40px)] text-navy',
      },
    }),
    pages: documentQuery(
      { page: pageMeta },
      {
        label: 'Pages',
        fields: ['description'],
        first: 12,
        editable: {
          parent: true,
          first: { max: 24 },
          types: { page: { orderBy: ['$tree', '$name', '$publishedAt'] } },
        },
      },
    ),
  }),
  editor: {
    spacing: paddingSpacing,
  },
})

export type SubpagesProps = PropsOf<typeof subpagesSchema>
