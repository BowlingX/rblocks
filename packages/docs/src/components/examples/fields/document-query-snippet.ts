import { documentQuery } from '@rblocks/core/fields'
import { field } from '@rblocks/core/schema'

const pageMeta = field.object({ description: field.string() })

const postMeta = field.object({
  description: field.string(),
  kind: field.enum({ label: 'Kind', options: ['news', 'guide'], index: true }),
})

export const pages = documentQuery(
  { page: pageMeta, post: postMeta },
  {
    label: 'Pages',
    fields: ['description'],
    editable: {
      parent: true,
      descendants: true,
      types: {
        page: { orderBy: ['$tree', '$name'] },
        post: { where: ['kind'], orderBy: ['$publishedAt', '$name'] },
      },
    },
  },
)
