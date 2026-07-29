import { PROSEMIRROR_NODE_SCHEMA_ID } from '@rblocks/core/schema'
import { z } from 'zod'

import type { McpDocumentSchema, McpDocumentTypeRegistry } from './types.js'

import {
  collectRichTextConstraints,
  type RichTextConstraint,
} from './richtext-constraints.js'
import { stubSchemaDefs } from './stub-defs.js'

export interface DocumentTypeDescriptor {
  type: string
  displayLabel?: string
  metaSchema: Record<string, unknown>
  externalFields: string[]
  richText: RichTextConstraint[]
}

function projectDocumentSchema(
  type: string,
  schema: McpDocumentSchema,
): DocumentTypeDescriptor {
  const descriptor: DocumentTypeDescriptor = {
    type,
    // Only the richtext def: set_document_meta parses metadata literally, so an
    // asset or link field here is transcribed whole rather than written as an id.
    metaSchema: stubSchemaDefs(z.toJSONSchema(schema.meta, { io: 'input' }), [
      PROSEMIRROR_NODE_SCHEMA_ID,
    ]),
    externalFields: schema.externalFields.map((field) => field.path.join('.')),
    richText: collectRichTextConstraints(schema.meta),
  }
  if (schema.displayLabel !== undefined) {
    descriptor.displayLabel = schema.displayLabel
  }
  return descriptor
}

export function projectDocumentTypeRegistry(
  registry: McpDocumentTypeRegistry,
): DocumentTypeDescriptor[] {
  return Object.entries(registry).map(([type, schema]) =>
    projectDocumentSchema(type, schema),
  )
}
