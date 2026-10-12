import { collectionQuery } from '@rblocks/core/fields'
import { defineComponent, field, type PropsOf } from '@rblocks/core/schema'
import { Newspaper } from 'lucide-react'

import { TEASER_READ } from '../blog/post'
import { collections } from '../collections'
import { heading, inline } from './richtext-defaults'
import { paddingProps, paddingSpacing } from './spacing'

/** How many posts the section lists unless editors change it. */
export const BLOG_POSTS_DEFAULT_COUNT = 3

export const blogPostsSchema = defineComponent({
  type: 'blogPosts',
  displayLabel: 'Blog posts',
  category: 'Sections',
  treeIcon: <Newspaper />,
  defaultValues: () => ({
    paddingTop: 96,
    paddingBottom: 96,
    eyebrow: inline('JOURNAL'),
    title: heading('Stories from the islands', 2),
    posts: {},
  }),
  props: field.object({
    ...paddingProps(),
    eyebrow: field.richtext({
      label: 'Eyebrow',
      singleBlock: { tag: 'inline' },
    }),
    title: field.richtext({
      label: 'Title',
      singleBlock: { tag: 'heading' },
      nodeClasses: {
        heading:
          'font-display text-[clamp(30px,3.6vw,48px)] leading-[1.12] text-balance text-navy',
      },
    }),
    posts: collectionQuery(collections.posts, {
      label: 'Posts',
      ...TEASER_READ,
      orderBy: 'date',
      direction: 'desc',
      first: BLOG_POSTS_DEFAULT_COUNT,
      editable: { where: ['category', 'featured'], first: { max: 12 } },
    }),
  }),
  editor: {
    spacing: paddingSpacing,
  },
})

export type BlogPostsProps = PropsOf<typeof blogPostsSchema>
