import { z } from 'zod'

import type { DocumentTypeDescriptor } from '../registry/document-types.js'
import type { ToolServer } from './guard.js'

import { RichTextConstraintSchema } from './constraint-schemas.js'
import { jsonResult } from './result.js'

const OutputSchema = z.object({
  documentTypes: z.array(
    z.object({
      type: z.string(),
      displayLabel: z.string().optional(),
      metaSchema: z.record(z.string(), z.unknown()),
      externalFields: z.array(z.string()),
      richText: z.array(RichTextConstraintSchema),
    }),
  ),
})

const DESCRIPTION = [
  'List the document types a page or template may be created as, with their',
  'document-level metadata fields as a JSON Schema. Pass one of these `type`',
  'values to create_document; symbols have no type. The metadata schema carries',
  'the defaults, which are not written to a document until something sets them,',
  'so a freshly created document reports empty metadata.',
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
