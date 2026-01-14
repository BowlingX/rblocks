// lib/cms/registry.ts
import { textSchema } from './schemas/text.schema'
import { stackSchema } from './schemas/stack.schema'
import { Text } from './components/Text'
import { Stack } from './components/Stack'

/** Schema-only registry for document layer */
export const schemaRegistry = {
  text: textSchema,
  stack: stackSchema,
} as const

/** Full registry with components for rendering */
export const componentRegistry = {
  text: { schema: textSchema, component: Text },
  stack: { schema: stackSchema, component: Stack },
} as const
