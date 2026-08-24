import type { SchemaRegistry } from '@rblocks/core/cms'

import { footerSchema } from './schemas/footer.schema'
import { headerSchema } from './schemas/header.schema'
import { heroSchema } from './schemas/hero.schema'
import { newsletterSchema } from './schemas/newsletter.schema'
import { offerCardSchema } from './schemas/offer-card.schema'
import { offersStripSchema } from './schemas/offers-strip.schema'
import { sliderSchema } from './schemas/slider.schema'
import { testimonialsSchema } from './schemas/testimonials.schema'
import { textBlockSchema } from './schemas/text-block.schema'
import { trustBadgesSchema } from './schemas/trust-badges.schema'

export const schemaRegistry = {
  footer: footerSchema,
  header: headerSchema,
  hero: heroSchema,
  newsletter: newsletterSchema,
  offerCard: offerCardSchema,
  offersStrip: offersStripSchema,
  slider: sliderSchema,
  testimonials: testimonialsSchema,
  textBlock: textBlockSchema,
  trustBadges: trustBadgesSchema,
} satisfies SchemaRegistry
