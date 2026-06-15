import { defineDocument, field } from '@rblocks/core/schema'
import { Pencil } from 'lucide-react'

import { imageMetaInput } from '../resolvers/image-meta.input'

export const blogPostDocumentType = defineDocument({
  type: 'blog-post',
  displayLabel: 'Blog Post',
  treeIcon: <Pencil />,
  meta: field.object({
    title: field.string({
      label: 'SEO Title',
      placeholder: 'Defaults to the post name.',
    }),
    description: field.string({
      label: 'Excerpt',
      placeholder: 'A short teaser shown in feeds and previews.',
    }),
    author: field.string({
      label: 'Author',
    }),
    cover: field.external(imageMetaInput),
    tags: field.array(field.string(), {
      label: 'Tags',
    }),
  }),
})
