import { content } from '../content'
import { postSummary, TEASER_READ } from './post'

const { posts } = content.collections

export async function blogPost(slug: string) {
  'use cache'
  const found = await posts.findOne({
    where: { slug },
    expand: TEASER_READ.expand,
  })
  if (!found) return null
  const [resolved] = await posts.resolve(
    [found],
    [...TEASER_READ.resolve, 'content'],
  )
  return resolved
    ? { ...postSummary(resolved), content: resolved.props.content }
    : null
}
