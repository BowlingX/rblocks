import type { SchemaRegistry } from '@rblocks/core/cms'

import { headerSchema } from './schemas/header.schema'
import { heroSchema } from './schemas/hero.schema'
import { sliderSchema } from './schemas/slider.schema'
import { textBlockSchema } from './schemas/text-block.schema'
import { trustBadgesSchema } from './schemas/trust-badges.schema'

export const schemaRegistry = {
  header: headerSchema,
  hero: heroSchema,
  slider: sliderSchema,
  textBlock: textBlockSchema,
  trustBadges: trustBadgesSchema,
} satisfies SchemaRegistry
