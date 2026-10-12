import { collectionPick } from '@rblocks/core/fields'
import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Star } from 'lucide-react'

import { TEASER_READ } from '../blog/post'
import { collections } from '../collections'
import { heading } from './richtext-defaults'
import { paddingProps, paddingSpacing } from './spacing'

export const featuredPostsSchema = defineComponent({
  type: 'featuredPosts',
  displayLabel: 'Featured posts',
  category: 'Sections',
  treeIcon: <Star />,
  defaultValues: () => ({
    paddingTop: 96,
    paddingBottom: 96,
    title: heading('Featured stories', 2),
    posts: { items: [] },
  }),
  props: field.object({
    ...paddingProps(),
    title: field.richtext({
      label: 'Title',
      singleBlock: { tag: 'heading' },
      nodeClasses: {
        heading:
          'font-display text-[clamp(30px,3.6vw,48px)] leading-[1.12] text-balance text-navy',
      },
    }),
    posts: collectionPick(collections.posts, {
      label: 'Posts',
      max: 3,
      ...TEASER_READ,
    }),
  }),
  editor: {
    spacing: paddingSpacing,
  },
})

export type FeaturedPostsProps = PropsOf<typeof featuredPostsSchema>
