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
    z.strictObject({ kind: z.literal('assetMetadata') }),
  ]),
  "Whose fields a form edits outside an open document: a collection's items, the properties of a document type, or the site's own asset metadata, not_found where it defines none.",
)

export const formsNativeMessages = defineMessages({
  'forms.describe': request(
    "The form of a schema's values, in the page's language.",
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
    "A value as its form starts: a stored one, or the properties a template holds, with the form's defaults filled in, or a new one with the schema's own defaults.",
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
        "What the backend stores: an item's value with the fields' transforms and defaults applied, any other as it is; null with issues.",
      ),
    }),
  ),
})

export type SchemaRef = z.infer<typeof schemaRefSchema>
