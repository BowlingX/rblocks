import * as z from 'zod'

import { defineMessages, request } from './catalog.js'
import { formIssueSchema } from './inspector.js'
import {
  jsonObjectSchema,
  languageTagSchema,
  schemaFormSchema,
} from './primitives.js'
import { described } from './registry.js'

export const collectionNameSchema = described(
  z.string().min(1),
  'A collection site.describe lists; another is not_found.',
)

export const collectionsNativeMessages = defineMessages({
  'collections.describeForm': request(
    "An item form of a collection in the page's language.",
    z.strictObject({ collection: collectionNameSchema }),
    z.strictObject({
      form: schemaFormSchema,
      locale: described(
        languageTagSchema,
        'The language the form is described in.',
      ),
    }),
  ),
  'collections.defaults': request(
    "An item's value as its form starts: a stored one with the form's defaults filled in, or a new item's with the collection's defaults.",
    z.strictObject({
      collection: collectionNameSchema,
      value: described(jsonObjectSchema.nullable(), 'Null for a new item.'),
    }),
    z.strictObject({ value: jsonObjectSchema }),
  ),
  'collections.parse': request(
    "Validates an item's value against the collection, refinements included, and answers what a save writes.",
    z.strictObject({
      collection: collectionNameSchema,
      value: jsonObjectSchema,
    }),
    z.strictObject({
      issues: z.array(formIssueSchema),
      data: described(
        jsonObjectSchema.nullable(),
        "The parsed value the backend stores, with the fields' transforms and defaults applied; null with issues.",
      ),
    }),
  ),
})
