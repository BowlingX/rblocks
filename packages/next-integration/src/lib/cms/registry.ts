import type { ComponentRegistry, SchemaRegistry } from '@rblocks/core/cms'

import { Header } from './components/header'
import { Hero } from './components/hero'
import { Slider } from './components/slider'
import { headerSchema } from './schemas/header.schema'
import { heroSchema } from './schemas/hero.schema'
import { sliderSchema } from './schemas/slider.schema'

const schemaRegistry = {
  header: headerSchema,
  hero: heroSchema,
  slider: sliderSchema,
} satisfies SchemaRegistry

export const componentRegistry: ComponentRegistry<typeof schemaRegistry> = {
  header: { schema: headerSchema, component: Header },
  hero: { schema: heroSchema, component: Hero },
  slider: { schema: sliderSchema, component: Slider },
}
