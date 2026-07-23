import type { ComponentRegistry, SchemaRegistry } from '@rblocks/core/cms'

import { Header } from './components/header'
import { Hero } from './components/hero'
import { Slider } from './components/slider'
import { TrustBadges } from './components/trust-badges'
import { headerSchema } from './schemas/header.schema'
import { heroSchema } from './schemas/hero.schema'
import { sliderSchema } from './schemas/slider.schema'
import { trustBadgesSchema } from './schemas/trust-badges.schema'

const schemaRegistry = {
  header: headerSchema,
  hero: heroSchema,
  slider: sliderSchema,
  trustBadges: trustBadgesSchema,
} satisfies SchemaRegistry

export const componentRegistry: ComponentRegistry<typeof schemaRegistry> = {
  header: { schema: headerSchema, component: Header },
  hero: { schema: heroSchema, component: Hero },
  slider: { schema: sliderSchema, component: Slider },
  trustBadges: { schema: trustBadgesSchema, component: TrustBadges },
}
