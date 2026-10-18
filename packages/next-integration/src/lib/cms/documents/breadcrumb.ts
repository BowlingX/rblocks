import { PreviewAccessError } from '@rblocks/core/preview'

import { getContent } from '../content'

export async function pageBreadcrumb(segments: readonly string[]) {
  const content = await getContent().catch((error: unknown) => {
    if (error instanceof PreviewAccessError) return null
    throw error
  })
  if (!content) return null
  const [page, home] = await Promise.all([
    content.documents.findOne({
      where: { $slugPath: segments.join('/') },
      expand: ['$ancestors'],
      fields: [],
    }),
    content.documents.findOne({ where: { $slugPath: '' }, fields: [] }),
  ])
  if (!page) return null
  const trail =
    home && !page.tree.ids.includes(home.id)
      ? [home, ...page.ancestors]
      : page.ancestors
  return { page, trail }
}
