import { z } from 'zod'

import type { McpDocumentSchema, McpDocumentTypeRegistry } from './types.js'

import {
  collectRichTextConstraints,
  type RichTextConstraint,
} from './richtext-constraints.js'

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
    metaSchema: z.toJSONSchema(schema.meta, { io: 'input' }),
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
