import type { ComponentRegistry } from '@rblocks/core/cms'

import { Footer } from './components/footer'
import { Header } from './components/header'
import { Hero } from './components/hero'
import { Slider } from './components/slider'
import { TextBlock } from './components/text-block'
import { TrustBadges } from './components/trust-badges'
import { schemaRegistry } from './schema-registry'
import { footerSchema } from './schemas/footer.schema'
import { headerSchema } from './schemas/header.schema'
import { heroSchema } from './schemas/hero.schema'
import { sliderSchema } from './schemas/slider.schema'
import { textBlockSchema } from './schemas/text-block.schema'
import { trustBadgesSchema } from './schemas/trust-badges.schema'

export const componentRegistry: ComponentRegistry<typeof schemaRegistry> = {
  footer: { schema: footerSchema, component: Footer },
  header: { schema: headerSchema, component: Header },
  hero: { schema: heroSchema, component: Hero },
  slider: { schema: sliderSchema, component: Slider },
  textBlock: { schema: textBlockSchema, component: TextBlock },
  trustBadges: { schema: trustBadgesSchema, component: TrustBadges },
}
