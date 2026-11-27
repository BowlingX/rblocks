import * as z from 'zod'

import { defineMessages, request } from './catalog.js'
import { jsonValueSchema } from './primitives.js'
import { described, named } from './registry.js'

/** The most options a search lookup answers with. */
export const LOOKUP_LIMIT_MAX = 50

export const lookupOptionSchema = named(
  'LookupOption',
  z.strictObject({
    value: jsonValueSchema,
    label: z.string(),
    description: z.string().optional(),
    image: described(z.string().optional(), 'Thumbnail URL.'),
    parent: described(
      jsonValueSchema.optional(),
      "Tree lookups: the parent option's value; absent for roots.",
    ),
    selectable: described(
      z.boolean().optional(),
      'False for options that only group others.',
    ),
  }),
)

const lookupOptionsSchema = named(
  'LookupOptions',
  z.strictObject({ options: z.array(lookupOptionSchema) }),
)

const lookupNameSchema = described(
  z.string().min(1),
  'The name the lookup resolver is registered under.',
)

const lookupModeSchema = named(
  'LookupMode',
  z.enum(['search', 'list', 'tree']),
  "How the lookup's options load, as the field using it says: searched on the server, or listed once as a list or a tree and filtered on the page.",
)

export const lookupNativeMessages = defineMessages({
  'lookup.search': request(
    'Searches the options of a lookup, on a canvas or site page.',
    z.strictObject({
      lookup: lookupNameSchema,
      mode: lookupModeSchema,
      query: z.string(),
      limit: described(
        z.number().int().positive().max(LOOKUP_LIMIT_MAX),
        'The most options native shows; list and tree lookups answer with all matches.',
      ),
    }),
    lookupOptionsSchema,
  ),
  'lookup.resolve': request(
    'The options of stored lookup values, to label them.',
    z.strictObject({
      lookup: lookupNameSchema,
      mode: lookupModeSchema,
      values: z.array(jsonValueSchema),
    }),
    lookupOptionsSchema,
  ),
})

export type LookupOption = z.infer<typeof lookupOptionSchema>
