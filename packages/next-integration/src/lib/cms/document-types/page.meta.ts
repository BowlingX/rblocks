import { field } from '@rblocks/core/schema'

import { asset } from '../asset-metadata'

export const pageMeta = field.object({
  title: field.string({
    label: 'SEO Title',
    placeholder: 'Falls back to the site title.',
  }),
  description: field.string({
    label: 'Meta Description',
    placeholder: 'Short summary for search engines and link previews.',
  }),
  ogImageUrl: asset({
    label: 'Open Graph Image',
  }),
  noIndex: field.boolean({
    label: 'Hide from search engines',
  }),
})
