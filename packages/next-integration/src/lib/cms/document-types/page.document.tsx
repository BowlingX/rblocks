import { defineDocument, symbolRef } from '@rblocks/core/schema'
import { FileText } from 'lucide-react'

import { blogPostsSchema } from '../schemas/blog-posts.schema'
import { featuredPostsSchema } from '../schemas/featured-posts.schema'
import { footerSchema } from '../schemas/footer.schema'
import { headerSchema } from '../schemas/header.schema'
import { heroSchema } from '../schemas/hero.schema'
import { newsletterSchema } from '../schemas/newsletter.schema'
import { offersStripSchema } from '../schemas/offers-strip.schema'
import { sliderSchema } from '../schemas/slider.schema'
import { subpagesSchema } from '../schemas/subpages.schema'
import { testimonialsSchema } from '../schemas/testimonials.schema'
import { textBlockSchema } from '../schemas/text-block.schema'
import { trustBadgesSchema } from '../schemas/trust-badges.schema'
import { pageMeta } from './page.meta'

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
    subpagesSchema,
    newsletterSchema,
    footerSchema,
    symbolRef,
  ],
  meta: pageMeta,
})
