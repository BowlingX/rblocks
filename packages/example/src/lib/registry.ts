import type { SchemaRegistry, ComponentRegistry } from '@rblocks/core/cms'

import { SectionBlock, TextBlock } from './components'
import { sectionSchema, textSchema } from './schemas'

export const schemaRegistry = {
  text: textSchema,
  section: sectionSchema,
} satisfies SchemaRegistry

export type ExampleSchemaRegistry = typeof schemaRegistry

export const componentRegistry: ComponentRegistry<ExampleSchemaRegistry> = {
  text: { schema: textSchema, component: TextBlock },
  section: { schema: sectionSchema, component: SectionBlock },
}
