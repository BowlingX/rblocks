import { content } from '../content'

export function pageBreadcrumb(segments: readonly string[]) {
  return content.documents.findOne({
    where: { $slugPath: segments.join('/') },
    expand: ['$ancestors'],
    fields: [],
  })
}
