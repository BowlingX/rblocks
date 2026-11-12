import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { componentSchemaFor } from '@rblocks/core/internal/editor/canvas-controls/component-schema.js'

/** The schema of the component `nodeId`; undefined for slots, symbols and missing nodes. */
export function componentSchemaOf(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
) {
  return componentSchemaFor(doc.registry, doc.getNodeType(nodeId))
}
