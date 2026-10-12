import { defineDocument, field, symbolRef } from '@rblocks/core/schema'
import { FileText } from 'lucide-react'

import { asset } from '../asset-metadata'
import { blogPostsSchema } from '../schemas/blog-posts.schema'
import { featuredPostsSchema } from '../schemas/featured-posts.schema'
import { footerSchema } from '../schemas/footer.schema'
import { headerSchema } from '../schemas/header.schema'
import { heroSchema } from '../schemas/hero.schema'
import { newsletterSchema } from '../schemas/newsletter.schema'
import { offersStripSchema } from '../schemas/offers-strip.schema'
import { sliderSchema } from '../schemas/slider.schema'
import { testimonialsSchema } from '../schemas/testimonials.schema'
import { textBlockSchema } from '../schemas/text-block.schema'
import { trustBadgesSchema } from '../schemas/trust-badges.schema'

export const pageDocumentType = defineDocument({
  type: 'page',
  displayLabel: 'Page',
  treeIcon: <FileText />,
  allowedTypes: [
    headerSchema,
    heroSchema,
    sliderSchema,
    offersStripSchema,
    textBlockSchema,
    trustBadgesSchema,
    testimonialsSchema,
    blogPostsSchema,
    featuredPostsSchema,
    newsletterSchema,
    footerSchema,
    symbolRef,
  ],
  meta: field.object({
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
  }),
})
