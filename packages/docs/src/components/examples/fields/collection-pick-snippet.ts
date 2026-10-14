import { collectionPick } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  publicRead: true,
  fields: field.object({ title: field.string(), teaser: field.string() }),
})

export const featuredPosts = collectionPick(posts, {
  label: 'Featured posts',
  fields: ['title', 'teaser'],
  max: 3,
})
