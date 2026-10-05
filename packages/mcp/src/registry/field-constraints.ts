import type { LookupFieldDescriptor } from '@rblocks/core/schema/meta'

import { collectLookupFields } from '@rblocks/core/schema/meta'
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

/** A lookup field with a dot-separated path; a `*` segment stands for any array index. */
export type LookupFieldConstraint = Omit<LookupFieldDescriptor, 'path'> & {
  path: string
}

export interface FieldConstraints {
  richText: RichTextConstraint[]
  /** Asset and link fields, each written as an id rather than as the whole object the JSON Schema shows. */
  references: ReferenceFieldConstraint[]
  /** Fields whose value must be an option `value` from search_lookup; absent when there are none. */
  lookups?: LookupFieldConstraint[]
}

function lookupConstraints(schema: z.ZodType) {
  return collectLookupFields(schema).map((field) => {
    const constraint: LookupFieldConstraint = {
      path: field.path.join('.'),
      lookup: field.lookup,
      mode: field.mode,
      multiple: field.multiple,
    }
    if (field.scope) constraint.scope = field.scope
    return constraint
  })
}

export function projectFieldSchema(
  schema: z.ZodType,
  externalFields: readonly { readonly path: readonly string[] }[],
) {
  const lookups = lookupConstraints(schema)
  return {
    jsonSchema: stubSchemaDefs(z.toJSONSchema(schema, { io: 'input' })),
    externalFields: externalFields.map((field) => field.path.join('.')),
    richText: collectRichTextConstraints(schema),
    references: collectReferenceFields(schema),
    ...(lookups.length > 0 ? { lookups } : {}),
  }
}
