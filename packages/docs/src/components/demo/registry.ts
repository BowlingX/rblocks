import type { ComponentRegistry, SchemaRegistry } from '@rblocks/core/cms'

import { Cta } from './blocks/cta'
import { FeatureCard } from './blocks/feature-card'
import { Features } from './blocks/features'
import { Hero } from './blocks/hero'
import { QuoteBlock } from './blocks/quote'
import {
  ctaSchema,
  featureSchema,
  featuresSchema,
  heroSchema,
  quoteSchema,
} from './schemas'

export const demoSchemas = {
  hero: heroSchema,
  features: featuresSchema,
  feature: featureSchema,
  quote: quoteSchema,
  cta: ctaSchema,
} satisfies SchemaRegistry

export const demoComponents: ComponentRegistry<typeof demoSchemas> = {
  hero: { schema: heroSchema, component: Hero },
  features: { schema: featuresSchema, component: Features },
  feature: { schema: featureSchema, component: FeatureCard },
  quote: { schema: quoteSchema, component: QuoteBlock },
  cta: { schema: ctaSchema, component: Cta },
}
