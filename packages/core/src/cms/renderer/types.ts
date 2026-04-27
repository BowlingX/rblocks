import type { ComponentType as ReactComponentType } from 'react'

import type { ComponentSchemaInput, PropsOf } from '#schema'

import type { SchemaRegistry } from '../document.js'

export interface ComponentRegistryEntry<
  TSchema extends ComponentSchemaInput = ComponentSchemaInput,
> {
  schema: TSchema
  component: ReactComponentType<PropsOf<TSchema>>
}

export type ComponentRegistry<
  TSchemaRegistry extends SchemaRegistry = SchemaRegistry,
> = {
  [K in keyof TSchemaRegistry]: ComponentRegistryEntry<TSchemaRegistry[K]>
}
