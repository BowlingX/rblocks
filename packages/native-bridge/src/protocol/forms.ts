import * as z from 'zod'

import { defineMessages, request } from './catalog.js'
import { formIssueSchema } from './inspector.js'
import {
  jsonObjectSchema,
  languageTagSchema,
  schemaFormSchema,
} from './primitives.js'
import { described, named } from './registry.js'

export const collectionNameSchema = described(
  z.string().min(1),
  'A collection site.describe lists; another is not_found.',
)

export const schemaRefSchema = named(
  'SchemaRef',
  z.discriminatedUnion('kind', [
    z.strictObject({
      kind: z.literal('collection'),
      collection: collectionNameSchema,
    }),
    z.strictObject({
      kind: z.literal('documentType'),
      type: described(
        z.string().min(1),
        'A document type site.describe lists; another is not_found.',
      ),
    }),
  ]),
  "Whose fields a form edits outside an open document: a collection's items, or the properties of a document type.",
)

export const formsNativeMessages = defineMessages({
  'forms.describe': request(
    "The form of a collection's items or a document type's properties, in the page's language.",
    z.strictObject({ schema: schemaRefSchema }),
    z.strictObject({
      form: schemaFormSchema,
      locale: described(
        languageTagSchema,
        'The language the form is described in.',
      ),
    }),
  ),
  'forms.defaults': request(
    "A value as its form starts: a stored one, or the properties a template holds, with the form's defaults filled in, or a new one with the defaults of the collection or type.",
    z.strictObject({
      schema: schemaRefSchema,
      value: described(jsonObjectSchema.nullable(), 'Null for a new one.'),
    }),
    z.strictObject({ value: jsonObjectSchema }),
  ),
  'forms.parse': request(
    'Validates a value, refinements included, and answers what a save writes.',
    z.strictObject({ schema: schemaRefSchema, value: jsonObjectSchema }),
    z.strictObject({
      issues: z.array(formIssueSchema),
      data: described(
        jsonObjectSchema.nullable(),
        "What the backend stores: an item's value with the fields' transforms and defaults applied, a document's properties as they are; null with issues.",
      ),
    }),
  ),
})

export type SchemaRef = z.infer<typeof schemaRefSchema>
