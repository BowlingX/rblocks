import { getContent } from '../content'
import { TEASER_READ } from './post'

const CATEGORY_POSTS = 24
const CHILD_POSTS = 3

export const categoryHref = ({
  tree,
}: {
  tree: { slugPath: string | null } | null
}) => (tree?.slugPath ? `/blog/category/${tree.slugPath}` : null)

/** The live category at the slug path with its ancestors, children and newest posts; null when there is none. */
export async function blogCategory(path: readonly string[]) {
  const { categories, posts } = (await getContent()).collections
  const category = await categories.findOne({
    where: { $slugPath: path.join('/') },
    expand: ['$ancestors'],
  })
  if (!category) return null
  const [children, listed] = await Promise.all([
    categories.find({
      where: { parent: category.id },
      referencedBy: {
        latest: {
          collection: posts.collection,
          field: 'category',
          within: true,
          fields: ['title', 'slug'],
          orderBy: 'date',
          direction: 'desc',
          first: CHILD_POSTS,
        },
      },
    }),
    posts.find({
      ...TEASER_READ,
      where: { category: { within: category.id } },
      orderBy: 'date',
      direction: 'desc',
      first: CATEGORY_POSTS,
    }),
  ])
  return {
    category,
    children: children.items,
    posts: await posts.resolve(listed.items, TEASER_READ.resolve),
  }
}
