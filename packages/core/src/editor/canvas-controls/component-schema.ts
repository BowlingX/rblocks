import type { ComponentSchemaInput } from '#schema'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import { ownValue } from '#utils/own-value.js'

/** The schema of a component of `type`; undefined for slots, symbol references and unknown types. */
export function componentSchemaFor(
  registry: PageDocument<SchemaRegistry>['registry'] | null | undefined,
  type: string | null | undefined,
): ComponentSchemaInput | undefined {
  if (type === NODE_TYPE_SLOT || type === NODE_TYPE_SYMBOL_REF) return undefined
  return ownValue(registry, type)
}
