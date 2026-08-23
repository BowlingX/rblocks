import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import type { FieldConstraints } from './field-constraints.js'

import { projectFieldSchema } from './field-constraints.js'

export interface DocumentTypeDescriptor extends FieldConstraints {
  type: string
  displayLabel?: string
  metaSchema: Record<string, unknown>
  externalFields: string[]
  allowedTypes: string[]
}

function projectDocumentSchema(
  type: string,
  schema: DocumentTypeRegistry[string],
): DocumentTypeDescriptor {
  const { jsonSchema, ...fields } = projectFieldSchema(
    schema.meta,
    schema.externalFields,
  )
  const descriptor: DocumentTypeDescriptor = {
    type,
    metaSchema: jsonSchema,
    allowedTypes: (schema.allowedTypes ?? []).map((t) => t.type),
    ...fields,
  }
  if (schema.displayLabel !== undefined) {
    descriptor.displayLabel = schema.displayLabel
  }
  return descriptor
}

export function projectDocumentTypeRegistry<
  TRegistry extends DocumentTypeRegistry,
>(registry: TRegistry): DocumentTypeDescriptor[] {
  return Object.entries(registry).map(([type, schema]) =>
    projectDocumentSchema(type, schema),
  )
}
