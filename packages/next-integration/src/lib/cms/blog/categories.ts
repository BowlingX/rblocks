import { content } from '../content'
import { TEASER_READ } from './post'

const { categories, posts } = content.collections

/** How many of a category's newest posts its page lists. */
const CATEGORY_POSTS = 24

/** How many newest posts each category right below lists. */
const CHILD_POSTS = 3

/** The page of a category, `/blog/category/travel/islands`; null for one without a slug path. */
export const categoryHref = ({
  tree,
}: {
  tree: { slugPath: string | null } | null
}) => (tree?.slugPath ? `/blog/category/${tree.slugPath}` : null)

/** The live category at the slug path with the categories above it, the categories right below it with the newest posts within each, and the newest posts of it and every category below it; null when there is none. */
export async function blogCategory(path: readonly string[]) {
  'use cache'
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
