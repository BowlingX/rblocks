import * as z from 'zod'

import type { DocumentTypeDescriptor } from '#registry/document-types.js'

import type { ToolServer } from './guard.js'

import {
  LookupFieldSchema,
  ReferenceFieldSchema,
  RichTextConstraintSchema,
} from './constraint-schemas.js'
import { jsonResult } from './result.js'

const DocumentTypeSchema = z.object({
  type: z.string(),
  displayLabel: z.string().optional(),
  metaSchema: z.record(z.string(), z.unknown()),
  externalFields: z.array(z.string()),
  allowedTypes: z.array(z.string()),
  richText: z.array(RichTextConstraintSchema),
  references: z.array(ReferenceFieldSchema),
  lookups: z.array(LookupFieldSchema).optional(),
}) satisfies z.ZodType<DocumentTypeDescriptor>

const OutputSchema = z.object({ documentTypes: z.array(DocumentTypeSchema) })

const DESCRIPTION = [
  'List the document types a page or template may be created as, with their',
  'metadata fields as a JSON Schema. Defaults are not written until something',
  'sets them, so a fresh document reports empty metadata. `references` are the',
  'asset and link fields, written as an id exactly like a component prop;',
  '`lookups` take an option `value` from search_lookup.',
  '`allowedTypes` lists the component types placeable as direct children of',
  'the document root; empty means unrestricted, and "$symbol-ref" means the',
  'root accepts symbol references.',
].join(' ')

export function registerDocumentTypesTool(
  server: ToolServer,
  documentTypes: DocumentTypeDescriptor[],
) {
  server.registerTool(
    'list_document_types',
    {
      title: 'List document types',
      description: DESCRIPTION,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => jsonResult({ documentTypes }),
  )
}
