import { getContent } from '../content'
import { postSummary, TEASER_READ } from './post'

export async function blogPost(slug: string) {
  const { posts } = (await getContent()).collections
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
