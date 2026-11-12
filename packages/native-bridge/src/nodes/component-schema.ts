import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { ComponentSchemaInput } from '@rblocks/core/schema'

import { NODE_TYPE_SLOT, NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'
import { ownValue } from '@rblocks/core/internal/utils/own-value.js'

/** The schema of the component `nodeId`; undefined for slots, symbols and missing nodes. */
export function componentSchemaOf(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
): ComponentSchemaInput | undefined {
  const type = doc.getNodeType(nodeId)
  if (type === NODE_TYPE_SLOT || type === NODE_TYPE_SYMBOL_REF) return undefined
  return ownValue(doc.registry, type)
}
