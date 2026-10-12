import { reference } from '@rblocks/core/fields'
import {
  defineComponent,
  defineResolverInput,
  field,
  type PropsOf,
} from '@rblocks/core/schema'
import { Newspaper } from 'lucide-react'

import type { BlogPostSummary } from '../blog/post'

import { collections } from '../collections'
import { heading, inline } from './richtext-defaults'
import { paddingProps, paddingSpacing } from './spacing'

export const blogPostsInput = defineResolverInput<BlogPostSummary[]>()({
  name: 'blogPosts',
  input: field.object(
    {
      category: reference(collections.categories, {
        label: 'Category',
        description: 'Only posts of this category; all posts when empty.',
      }),
      limit: field.number({ label: 'Number of posts' }).int().min(1).max(12),
    },
    { label: 'Posts' },
  ),
})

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
    posts: { category: null, limit: 3 },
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
    posts: field.external(blogPostsInput, { refetch: 'always' }),
  }),
  editor: {
    spacing: paddingSpacing,
  },
})

export type BlogPostsProps = PropsOf<typeof blogPostsSchema>
