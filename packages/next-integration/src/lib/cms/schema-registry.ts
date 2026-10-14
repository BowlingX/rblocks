import type { SchemaRegistry } from '@rblocks/core/cms'

import { blogPostsSchema } from './schemas/blog-posts.schema'
import { featuredPostsSchema } from './schemas/featured-posts.schema'
import { footerSchema } from './schemas/footer.schema'
import { headerSchema } from './schemas/header.schema'
import { heroSchema } from './schemas/hero.schema'
import { newsletterSchema } from './schemas/newsletter.schema'
import { offerCardSchema } from './schemas/offer-card.schema'
import { offersStripSchema } from './schemas/offers-strip.schema'
import { sliderSchema } from './schemas/slider.schema'
import { subpagesSchema } from './schemas/subpages.schema'
import { testimonialsSchema } from './schemas/testimonials.schema'
import { textBlockSchema } from './schemas/text-block.schema'
import { trustBadgesSchema } from './schemas/trust-badges.schema'

export const schemaRegistry = {
  blogPosts: blogPostsSchema,
  featuredPosts: featuredPostsSchema,
  footer: footerSchema,
  header: headerSchema,
  hero: heroSchema,
  newsletter: newsletterSchema,
  offerCard: offerCardSchema,
  offersStrip: offersStripSchema,
  slider: sliderSchema,
  subpages: subpagesSchema,
  testimonials: testimonialsSchema,
  textBlock: textBlockSchema,
  trustBadges: trustBadgesSchema,
} satisfies SchemaRegistry
