import type { ComponentRegistry } from '@rblocks/core/cms'

import { BlogPosts } from './components/blog-posts'
import { FeaturedPosts } from './components/featured-posts'
import { Footer } from './components/footer'
import { Header } from './components/header'
import { Hero } from './components/hero'
import { Newsletter } from './components/newsletter'
import { OfferCard } from './components/offer-card'
import { OffersStrip } from './components/offers-strip'
import { Slider } from './components/slider'
import { Subpages } from './components/subpages'
import { Testimonials } from './components/testimonials'
import { TextBlock } from './components/text-block'
import { TrustBadges } from './components/trust-badges'
import { schemaRegistry } from './schema-registry'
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

export const componentRegistry: ComponentRegistry<typeof schemaRegistry> = {
  blogPosts: { schema: blogPostsSchema, component: BlogPosts },
  featuredPosts: { schema: featuredPostsSchema, component: FeaturedPosts },
  footer: { schema: footerSchema, component: Footer },
  header: { schema: headerSchema, component: Header },
  hero: { schema: heroSchema, component: Hero },
  newsletter: { schema: newsletterSchema, component: Newsletter },
  offerCard: { schema: offerCardSchema, component: OfferCard },
  offersStrip: { schema: offersStripSchema, component: OffersStrip },
  slider: { schema: sliderSchema, component: Slider },
  subpages: { schema: subpagesSchema, component: Subpages },
  testimonials: { schema: testimonialsSchema, component: Testimonials },
  textBlock: { schema: textBlockSchema, component: TextBlock },
  trustBadges: { schema: trustBadgesSchema, component: TrustBadges },
}
