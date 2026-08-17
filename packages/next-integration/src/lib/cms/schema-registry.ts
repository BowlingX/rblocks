import type { SchemaRegistry } from '@rblocks/core/cms'

import { footerSchema } from './schemas/footer.schema'
import { headerSchema } from './schemas/header.schema'
import { heroSchema } from './schemas/hero.schema'
import { sliderSchema } from './schemas/slider.schema'
import { textBlockSchema } from './schemas/text-block.schema'
import { trustBadgesSchema } from './schemas/trust-badges.schema'

export const schemaRegistry = {
  footer: footerSchema,
  header: headerSchema,
  hero: heroSchema,
  slider: sliderSchema,
  textBlock: textBlockSchema,
  trustBadges: trustBadgesSchema,
} satisfies SchemaRegistry
