import * as z from 'zod'

import { defineMessages, request } from './catalog.js'
import { formIssueSchema } from './inspector.js'
import {
  emptySchema,
  jsonObjectSchema,
  languageTagSchema,
} from './primitives.js'
import { described, named } from './registry.js'

const metadataFormSchema = named(
  'AssetMetadataForm',
  z.strictObject({
    jsonSchema: jsonObjectSchema,
    uiSchema: described(
      jsonObjectSchema,
      'The UI schema, with option labels rendered to text and SVG.',
    ),
  }),
)

export const assetsNativeMessages = defineMessages({
  'assets.describeMetadata': request(
    "The form of the site's own asset metadata, which the asset edit form shows beside the built-in fields.",
    emptySchema,
    z.strictObject({
      form: described(
        metadataFormSchema.nullable(),
        'Null when the site defines no asset metadata.',
      ),
      locale: described(
        languageTagSchema,
        'The language the form is described in.',
      ),
    }),
  ),
  'assets.validateMetadata': request(
    "Validates an asset's own metadata against the site's schema, refinements included; no issues when the site defines none.",
    z.strictObject({ value: jsonObjectSchema }),
    z.strictObject({ issues: z.array(formIssueSchema) }),
  ),
})
