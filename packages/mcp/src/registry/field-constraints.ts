import * as z from 'zod'

import {
  collectReferenceFields,
  type ReferenceFieldConstraint,
} from './reference-fields.js'
import {
  collectRichTextConstraints,
  type RichTextConstraint,
} from './richtext-constraints.js'
import { stubSchemaDefs } from './stub-defs.js'

export interface FieldConstraints {
  richText: RichTextConstraint[]
  /** Asset and link fields, each written as an id rather than as the whole object the JSON Schema shows. */
  references: ReferenceFieldConstraint[]
}

export function projectFieldSchema(
  schema: z.ZodType,
  externalFields: readonly { readonly path: readonly string[] }[],
) {
  return {
    jsonSchema: stubSchemaDefs(z.toJSONSchema(schema, { io: 'input' })),
    externalFields: externalFields.map((field) => field.path.join('.')),
    richText: collectRichTextConstraints(schema),
    references: collectReferenceFields(schema),
  }
}
